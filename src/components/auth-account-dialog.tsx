'use client'

import { Check, Gem, LogOut, Shield, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { UserBadges } from '@/components/user-badges'
import { useToast } from '@/hooks/use-toast'
import { ESMERALDA_RANK, USER_RANKS, nextRank, rankForCount } from '@/lib/ranks'
import type { UserProfile } from '@/lib/types'
import { cn } from '@/lib/utils'

interface AuthAccountDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'login' | 'register'
  onModeChange: (mode: 'login' | 'register') => void
  user: UserProfile | null
  onUserChange: (user: UserProfile | null, pendingCount?: number) => void
  onOpenAdmin: () => void
}

export function AuthAccountDialog({
  open,
  onOpenChange,
  mode,
  onModeChange,
  user,
  onUserChange,
  onOpenAdmin,
}: AuthAccountDialogProps) {
  const { toast } = useToast()
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleOpenChange = (nextOpen: boolean) => {
    setError(null)
    setPassword('')
    onOpenChange(nextOpen)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Introduce tu usuario y tu contraseña')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        user?: UserProfile
        pendingRestaurantsCount?: number
        error?: string
      }
      if (!res.ok || !data.user) {
        throw new Error(data.error ?? 'No se pudo iniciar sesión')
      }
      onUserChange(data.user, data.pendingRestaurantsCount ?? 0)
      setUsername('')
      setPassword('')
      onOpenChange(false)
      toast({
        title: `¡Hola, ${data.user.displayName}!`,
        description: 'Ya puedes publicar reseñas y sumar para tu rango',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inténtalo de nuevo')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (displayName.trim().length < 2) {
      setError('Escribe tu nombre visible (al menos 2 letras)')
      return
    }
    if (username.trim().length < 3) {
      setError('El usuario debe tener al menos 3 caracteres')
      return
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName.trim(),
          username: username.trim(),
          password,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        user?: UserProfile
        error?: string
      }
      if (!res.ok || !data.user) {
        throw new Error(data.error ?? 'No se pudo crear la cuenta')
      }
      onUserChange(data.user)
      setDisplayName('')
      setUsername('')
      setPassword('')
      onOpenChange(false)
      toast({
        title: `¡Cuenta creada, ${data.user.displayName}!`,
        description: 'Cada reseña que publiques cuenta para subir de rango',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inténtalo de nuevo')
    } finally {
      setSubmitting(false)
    }
  }

  const handleLogout = async () => {
    setSubmitting(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      onUserChange(null, 0)
      onOpenChange(false)
      toast({ title: 'Sesión cerrada' })
    } finally {
      setSubmitting(false)
    }
  }

  const currentRank = user ? rankForCount(user.reviewCount) : null
  const upcomingRank = user ? nextRank(user.reviewCount) : null
  const progressPct = user
    ? upcomingRank
      ? Math.min(100, Math.round((user.reviewCount / upcomingRank.min) * 100))
      : 100
    : 0

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto bm-scroll">
        {user ? (
          <>
            <DialogHeader className="pr-8">
              <DialogTitle className="flex items-center gap-2.5">
                <Avatar className="size-9">
                  <AvatarFallback className="bg-primary/15 text-primary font-bold">
                    {[...user.displayName.trim()][0]?.toUpperCase() ?? '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 text-left">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="truncate leading-tight">{user.displayName}</p>
                    {user.isAdmin && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        <Shield className="size-2.5" />
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-normal text-muted-foreground">
                    @{user.username}
                  </p>
                </div>
              </DialogTitle>
              <DialogDescription>
                Tus reseñas acumuladas y tu progreso en los rangos de Gold Burguer.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="rounded-lg border bg-secondary/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Reseñas publicadas
                  </span>
                  <span className="text-lg font-bold tabular-nums text-primary">
                    {user.reviewCount}
                  </span>
                </div>

                {(user.isEsmeralda || currentRank) ? (
                  <UserBadges
                    reviewCount={user.reviewCount}
                    isEsmeralda={user.isEsmeralda}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Todavía sin rango · consigue tu primer rango al llegar a{' '}
                    {USER_RANKS[0]?.min} reseñas.
                  </p>
                )}

                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {upcomingRank
                      ? `Te faltan ${upcomingRank.min - user.reviewCount} ${upcomingRank.min - user.reviewCount === 1 ? 'reseña' : 'reseñas'} para alcanzar el rango ${upcomingRank.label}.`
                      : `¡Has alcanzado el rango máximo por valoraciones: ${currentRank?.label}!`}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Escalera de rangos
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {USER_RANKS.map((rank) => {
                    const unlocked = user.reviewCount >= rank.min
                    return (
                      <div
                        key={rank.id}
                        className={cn(
                          'flex items-center justify-between rounded-md border px-3 py-1.5 text-xs',
                          unlocked
                            ? 'border-primary/40 bg-primary/5'
                            : 'border-border/70 opacity-75',
                        )}
                      >
                        <span className="inline-flex items-center gap-2 font-medium">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                              rank.chip,
                            )}
                          >
                            <rank.icon className="size-3" />
                            {rank.label}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground tabular-nums">
                          {rank.min} reseñas
                          {unlocked && <Check className="size-3.5 text-primary" />}
                        </span>
                      </div>
                    )
                  })}
                  <div
                    className={cn(
                      'flex items-center justify-between rounded-md border px-3 py-1.5 text-xs',
                      user.isEsmeralda
                        ? 'border-emerald-400/50 bg-emerald-400/10'
                        : 'border-border/70 opacity-80',
                    )}
                  >
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                        ESMERALDA_RANK.chip,
                      )}
                    >
                      <Gem className="size-3" />
                      {ESMERALDA_RANK.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Prestigio · solo administrador
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false)
                    onOpenAdmin()
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Shield className="size-3.5 text-emerald-400" />
                  Panel Admin (Solicitudes, Locales, Reseñas y Usuarios)
                </button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleLogout()}
                  disabled={submitting}
                >
                  <LogOut className="size-3.5" />
                  Cerrar sesión
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <DialogHeader className="pr-8">
              <DialogTitle className="flex items-center gap-2 bm-gold-text">
                <UserRound className="size-5 text-primary" />
                Tu cuenta en Gold Burguer
              </DialogTitle>
              <DialogDescription>
                Crea una cuenta en segundos para publicar reseñas, acumular
                valoraciones y subir de rango (Bronce → Diamante).
              </DialogDescription>
            </DialogHeader>

            <Tabs
              value={mode}
              onValueChange={(v) => {
                onModeChange(v as 'login' | 'register')
                setError(null)
              }}
            >
              <TabsList className="w-full grid grid-cols-2">
                <TabsTrigger value="register">Crear cuenta</TabsTrigger>
                <TabsTrigger value="login">Iniciar sesión</TabsTrigger>
              </TabsList>

              <TabsContent value="register" className="pt-3">
                <form onSubmit={handleRegister} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-display">Nombre visible</Label>
                    <Input
                      id="reg-display"
                      value={displayName}
                      onChange={(e) => {
                        setError(null)
                        setDisplayName(e.target.value)
                      }}
                      placeholder="p. ej. Pablo"
                      maxLength={32}
                      autoComplete="name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-username">Usuario (sin espacios)</Label>
                    <Input
                      id="reg-username"
                      value={username}
                      onChange={(e) => {
                        setError(null)
                        setUsername(e.target.value)
                      }}
                      placeholder="p. ej. pablo_ba"
                      maxLength={24}
                      autoComplete="username"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-password">Contraseña</Label>
                    <Input
                      id="reg-password"
                      type="password"
                      value={password}
                      onChange={(e) => {
                        setError(null)
                        setPassword(e.target.value)
                      }}
                      placeholder="Mínimo 6 caracteres"
                      maxLength={72}
                      autoComplete="new-password"
                    />
                  </div>
                  {error && (
                    <p className="text-sm text-destructive" role="alert">
                      {error}
                    </p>
                  )}
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Creando cuenta...' : 'Crear cuenta y entrar'}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="login" className="pt-3">
                <form onSubmit={handleLogin} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-username">Usuario</Label>
                    <Input
                      id="login-username"
                      value={username}
                      onChange={(e) => {
                        setError(null)
                        setUsername(e.target.value)
                      }}
                      placeholder="Tu nombre de usuario"
                      maxLength={24}
                      autoComplete="username"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="login-password">Contraseña</Label>
                    <Input
                      id="login-password"
                      type="password"
                      value={password}
                      onChange={(e) => {
                        setError(null)
                        setPassword(e.target.value)
                      }}
                      placeholder="Tu contraseña"
                      maxLength={72}
                      autoComplete="current-password"
                    />
                  </div>
                  {error && (
                    <p className="text-sm text-destructive" role="alert">
                      {error}
                    </p>
                  )}
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Entrando...' : 'Entrar'}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
