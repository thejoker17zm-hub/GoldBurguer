'use client'

import { Gem, Loader2, Search, Shield } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { UserBadges } from '@/components/user-badges'
import { useToast } from '@/hooks/use-toast'
import { normalizeText } from '@/lib/text'
import type { AdminUserItem } from '@/lib/types'

interface AdminEsmeraldaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: () => Promise<void>
}

export function AdminEsmeraldaDialog({
  open,
  onOpenChange,
  onUpdated,
}: AdminEsmeraldaDialogProps) {
  const { toast } = useToast()
  const [pin, setPin] = useState('')
  const [unlockedPin, setUnlockedPin] = useState<string | null>(null)
  const [users, setUsers] = useState<AdminUserItem[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPin('')
      setUnlockedPin(null)
      setUsers([])
      setSearch('')
      setError(null)
      setLoading(false)
      setTogglingId(null)
    }
    onOpenChange(nextOpen)
  }

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pin.trim()) {
      setError('Introduce tu código de administrador')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pin.trim() }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        users?: AdminUserItem[]
        error?: string
      }
      if (!res.ok || !data.users) {
        throw new Error(data.error ?? 'No se pudo acceder al panel')
      }
      setUnlockedPin(pin.trim())
      setUsers(data.users)
      setPin('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inténtalo de nuevo')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleEsmeralda = async (target: AdminUserItem) => {
    if (!unlockedPin) return
    const nextValue = !target.isEsmeralda
    setTogglingId(target.id)
    try {
      const res = await fetch(`/api/admin/users/${target.id}/esmeralda`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: unlockedPin, isEsmeralda: nextValue }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        isEsmeralda?: boolean
        error?: string
      }
      if (!res.ok) {
        throw new Error(data.error ?? 'No se pudo actualizar el rango')
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, isEsmeralda: nextValue } : u,
        ),
      )
      toast({
        title: nextValue ? 'Esmeralda concedida' : 'Esmeralda retirada',
        description: `${target.displayName} (@${target.username})`,
      })
      await onUpdated()
    } catch (err) {
      toast({
        title: 'No se pudo actualizar',
        description: err instanceof Error ? err.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setTogglingId(null)
    }
  }

  const filteredUsers = useMemo(() => {
    const q = normalizeText(search)
    if (!q) return users
    return users.filter(
      (u) =>
        normalizeText(u.displayName).includes(q) ||
        normalizeText(u.username).includes(q),
    )
  }, [users, search])

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85dvh] overflow-y-auto bm-scroll">
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2">
            <Shield className="size-5 text-emerald-400" />
            Panel Esmeralda · Administrador
          </DialogTitle>
          <DialogDescription>
            {unlockedPin
              ? 'Asigna o quita el rango especial de prestigio «Esmeralda» a tu cuenta o a cualquier usuario.'
              : 'Introduce tu código de administrador (ADMIN_PIN) para gestionar quién tiene el rango Esmeralda.'}
          </DialogDescription>
        </DialogHeader>

        {!unlockedPin ? (
          <form onSubmit={handleUnlock} className="space-y-3">
            <Input
              type="password"
              value={pin}
              onChange={(e) => {
                setError(null)
                setPin(e.target.value)
              }}
              placeholder="Código de administrador"
              aria-label="Código de administrador"
              autoComplete="off"
            />
            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={loading || !pin.trim()}
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Comprobando...
                </>
              ) : (
                'Entrar al panel'
              )}
            </Button>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar usuario por nombre o @usuario..."
                className="pl-8"
                aria-label="Buscar usuario"
              />
            </div>

            {filteredUsers.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                {users.length === 0
                  ? 'Todavía no hay usuarios registrados. Crea primero tu cuenta en «Entrar» y aparecerás aquí para ponerte Esmeralda.'
                  : 'Ningún usuario coincide con esa búsqueda.'}
              </div>
            ) : (
              <ul className="space-y-2">
                {filteredUsers.map((u) => {
                  const busy = togglingId === u.id
                  return (
                    <li
                      key={u.id}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-sm truncate">
                            {u.displayName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            @{u.username}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {u.reviewCount}{' '}
                            {u.reviewCount === 1 ? 'reseña' : 'reseñas'}
                          </span>
                          <UserBadges
                            reviewCount={u.reviewCount}
                            isEsmeralda={u.isEsmeralda}
                            compact
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={u.isEsmeralda ? 'outline' : 'default'}
                        disabled={busy}
                        onClick={() => void handleToggleEsmeralda(u)}
                        className={
                          u.isEsmeralda
                            ? 'shrink-0 border-emerald-400/50 text-emerald-300 hover:bg-emerald-400/10'
                            : 'shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white'
                        }
                      >
                        {busy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Gem className="size-3.5" />
                        )}
                        {u.isEsmeralda ? 'Quitar' : 'Dar Esmeralda'}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
