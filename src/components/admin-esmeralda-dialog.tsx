'use client'

import {
  ArrowLeft,
  Gem,
  Loader2,
  MapPin,
  Pencil,
  Save,
  Search,
  Shield,
  Trash2,
} from 'lucide-react'
import dynamic from 'next/dynamic'
import { useMemo, useState } from 'react'
import type { PickerFocus } from '@/components/map-picker'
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
import { BADAJOZ_ZONE_PRESETS, isWithinBadajozProvince } from '@/lib/geo'
import { normalizeText } from '@/lib/text'
import type { AdminUserItem, RestaurantWithReviews } from '@/lib/types'

const MapPicker = dynamic(() => import('@/components/map-picker'), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-muted/40">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  ),
})

interface AdminEsmeraldaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  restaurants: RestaurantWithReviews[]
  initialTab: 'users' | 'restaurants'
  initialRestaurantId: string | null
  onUpdated: (deletedRestaurantId?: string) => Promise<void>
}

export function AdminEsmeraldaDialog({
  open,
  onOpenChange,
  restaurants,
  initialTab,
  initialRestaurantId,
  onUpdated,
}: AdminEsmeraldaDialogProps) {
  const { toast } = useToast()
  const [pin, setPin] = useState('')
  const [unlockedPin, setUnlockedPin] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'users' | 'restaurants'>(initialTab)

  // Usuarios (Esmeralda)
  const [users, setUsers] = useState<AdminUserItem[]>([])
  const [userSearch, setUserSearch] = useState('')
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null)

  // Locales (Editar ubicación / Borrar)
  const [restaurantSearch, setRestaurantSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editAddress, setEditAddress] = useState('')
  const [editCoords, setEditCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  )
  const [editFocus, setEditFocus] = useState<PickerFocus | null>(null)
  const [savingRestaurant, setSavingRestaurant] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const startEditing = (r: RestaurantWithReviews) => {
    setEditingId(r.id)
    setEditName(r.name)
    setEditAddress(r.address)
    setEditCoords({ lat: r.lat, lng: r.lng })
    setEditFocus(null)
    setConfirmDeleteId(null)
  }

  const clearEditing = () => {
    setEditingId(null)
    setEditName('')
    setEditAddress('')
    setEditCoords(null)
    setEditFocus(null)
    setConfirmDeleteId(null)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPin('')
      setUnlockedPin(null)
      setUsers([])
      setUserSearch('')
      setRestaurantSearch('')
      clearEditing()
      setError(null)
      setLoading(false)
      setTogglingUserId(null)
      setSavingRestaurant(false)
      setDeletingId(null)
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
      setActiveTab(initialTab)
      if (initialTab === 'restaurants' && initialRestaurantId) {
        const target = restaurants.find((r) => r.id === initialRestaurantId)
        if (target) startEditing(target)
      }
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
    setTogglingUserId(target.id)
    try {
      const res = await fetch(`/api/admin/users/${target.id}/esmeralda`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: unlockedPin, isEsmeralda: nextValue }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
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
      setTogglingUserId(null)
    }
  }

  const handleSaveRestaurant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!unlockedPin || !editingId || !editCoords) return
    if (editName.trim().length < 2 || editAddress.trim().length < 4) {
      toast({
        title: 'Faltan datos',
        description: 'Introduce un nombre y una dirección válidos',
        variant: 'destructive',
      })
      return
    }
    if (!isWithinBadajozProvince(editCoords.lat, editCoords.lng)) {
      toast({
        title: 'Fuera de la provincia de Badajoz',
        description: 'Marca un punto dentro de Badajoz o su provincia',
        variant: 'destructive',
      })
      return
    }

    setSavingRestaurant(true)
    try {
      const res = await fetch(`/api/admin/restaurants/${editingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: unlockedPin,
          name: editName.trim(),
          address: editAddress.trim(),
          lat: editCoords.lat,
          lng: editCoords.lng,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(data.error ?? 'No se pudo guardar el local')
      }
      toast({
        title: 'Local actualizado',
        description: `${editName.trim()} · todas sus reseñas se han conservado`,
      })
      clearEditing()
      await onUpdated()
    } catch (err) {
      toast({
        title: 'Error al guardar',
        description: err instanceof Error ? err.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setSavingRestaurant(false)
    }
  }

  const handleDeleteRestaurant = async (target: RestaurantWithReviews) => {
    if (!unlockedPin) return
    setDeletingId(target.id)
    try {
      const res = await fetch(`/api/admin/restaurants/${target.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: unlockedPin }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(data.error ?? 'No se pudo borrar el local')
      }
      toast({
        title: 'Hamburguesería eliminada',
        description: `${target.name} se ha quitado del mapa`,
      })
      if (editingId === target.id) clearEditing()
      setConfirmDeleteId(null)
      await onUpdated(target.id)
    } catch (err) {
      toast({
        title: 'No se pudo borrar',
        description: err instanceof Error ? err.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setDeletingId(null)
    }
  }

  const filteredUsers = useMemo(() => {
    const q = normalizeText(userSearch)
    if (!q) return users
    return users.filter(
      (u) =>
        normalizeText(u.displayName).includes(q) ||
        normalizeText(u.username).includes(q),
    )
  }, [users, userSearch])

  const filteredRestaurants = useMemo(() => {
    const q = normalizeText(restaurantSearch)
    if (!q) return restaurants
    return restaurants.filter(
      (r) =>
        normalizeText(r.name).includes(q) ||
        normalizeText(r.address).includes(q),
    )
  }, [restaurants, restaurantSearch])

  const editingRestaurant = editingId
    ? restaurants.find((r) => r.id === editingId) ?? null
    : null

  const editOutsideProvince =
    editCoords !== null &&
    !isWithinBadajozProvince(editCoords.lat, editCoords.lng)

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90dvh] overflow-y-auto bm-scroll">
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2">
            <Shield className="size-5 text-emerald-400" />
            Panel de administrador
          </DialogTitle>
          <DialogDescription>
            {unlockedPin
              ? 'Gestiona los locales del mapa (mover ubicación sin perder reseñas o borrar cerrados) y asigna el rango Esmeralda.'
              : 'Introduce tu código de administrador (ADMIN_PIN) para editar o borrar locales y gestionar el rango Esmeralda.'}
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
          <Tabs
            value={activeTab}
            onValueChange={(v) => {
              setActiveTab(v as 'users' | 'restaurants')
              setConfirmDeleteId(null)
            }}
          >
            <TabsList className="w-full grid grid-cols-2">
              <TabsTrigger value="restaurants">
                Locales ({restaurants.length})
              </TabsTrigger>
              <TabsTrigger value="users">Esmeralda ({users.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="restaurants" className="pt-3 space-y-3">
              {editingRestaurant && editCoords ? (
                <form onSubmit={handleSaveRestaurant} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearEditing}
                      className="h-8 px-2"
                    >
                      <ArrowLeft className="size-4" />
                      Volver a la lista
                    </Button>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {editingRestaurant.reviewCount}{' '}
                      {editingRestaurant.reviewCount === 1
                        ? 'reseña conservada'
                        : 'reseñas conservadas'}
                    </span>
                  </div>

                  <p className="text-xs text-emerald-300 rounded-md border border-emerald-400/30 bg-emerald-400/10 px-3 py-2">
                    Al cambiar el nombre, dirección o punto del mapa se conservan
                    intactas todas las reseñas y condecoraciones de este local.
                  </p>

                  <div className="space-y-1.5">
                    <Label htmlFor="admin-edit-name">Nombre</Label>
                    <Input
                      id="admin-edit-name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={80}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="admin-edit-address">Dirección</Label>
                    <Input
                      id="admin-edit-address"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      maxLength={160}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Pulsa en el mapa para fijar la nueva ubicación</Label>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setEditFocus({
                            lat: editingRestaurant.lat,
                            lng: editingRestaurant.lng,
                            zoom: 16,
                            key: Date.now(),
                          })
                        }
                        className="rounded-full border border-primary/50 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary"
                      >
                        Posición actual
                      </button>
                      {BADAJOZ_ZONE_PRESETS.map((zone) => (
                        <button
                          key={zone.id}
                          type="button"
                          onClick={() =>
                            setEditFocus({
                              lat: zone.lat,
                              lng: zone.lng,
                              zoom: zone.zoom,
                              key: Date.now(),
                            })
                          }
                          className="rounded-full border border-border bg-secondary/60 hover:border-primary/60 hover:bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium transition-colors"
                        >
                          {zone.label}
                        </button>
                      ))}
                    </div>

                    <div className="h-56 rounded-md border overflow-hidden relative isolate">
                      <MapPicker
                        key={editingRestaurant.id}
                        value={editCoords}
                        onChange={setEditCoords}
                        focus={editFocus}
                        initialCenter={{
                          lat: editingRestaurant.lat,
                          lng: editingRestaurant.lng,
                        }}
                        initialZoom={16}
                      />
                    </div>

                    <p
                      className={
                        editOutsideProvince
                          ? 'text-xs text-destructive flex items-center gap-1'
                          : 'text-xs text-muted-foreground flex items-center gap-1'
                      }
                    >
                      <MapPin className="size-3 shrink-0" />
                      {editOutsideProvince
                        ? 'Ese punto está fuera de la provincia de Badajoz.'
                        : `Ubicación seleccionada: ${editCoords.lat.toFixed(5)}, ${editCoords.lng.toFixed(5)}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {confirmDeleteId === editingRestaurant.id ? (
                      <div className="flex items-center gap-2 w-full rounded-md border border-destructive/50 bg-destructive/10 p-2.5">
                        <span className="text-xs text-destructive flex-1">
                          ¿Borrar «{editingRestaurant.name}»
                          {editingRestaurant.reviewCount > 0
                            ? ` y sus ${editingRestaurant.reviewCount} ${editingRestaurant.reviewCount === 1 ? 'reseña' : 'reseñas'}`
                            : ''}
                          {' '}definitivamente?
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={deletingId === editingRestaurant.id}
                        >
                          Cancelar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            void handleDeleteRestaurant(editingRestaurant)
                          }
                          disabled={deletingId === editingRestaurant.id}
                        >
                          {deletingId === editingRestaurant.id
                            ? 'Borrando...'
                            : 'Sí, borrar'}
                        </Button>
                      </div>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmDeleteId(editingRestaurant.id)}
                          className="text-destructive border-destructive/40 hover:bg-destructive/10"
                        >
                          <Trash2 className="size-3.5" />
                          Borrar local
                        </Button>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={clearEditing}
                            disabled={savingRestaurant}
                          >
                            Cancelar
                          </Button>
                          <Button
                            type="submit"
                            size="sm"
                            disabled={savingRestaurant || editOutsideProvince}
                          >
                            {savingRestaurant ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Save className="size-3.5" />
                            )}
                            {savingRestaurant ? 'Guardando...' : 'Guardar cambios'}
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </form>
              ) : (
                <>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                    <Input
                      value={restaurantSearch}
                      onChange={(e) => setRestaurantSearch(e.target.value)}
                      placeholder="Buscar hamburguesería por nombre o dirección..."
                      className="pl-8"
                      aria-label="Buscar hamburguesería para editar o borrar"
                    />
                  </div>

                  {filteredRestaurants.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                      No hay locales que coincidan con esa búsqueda.
                    </div>
                  ) : (
                    <ul className="space-y-2 max-h-[50vh] overflow-y-auto bm-scroll pr-1">
                      {filteredRestaurants.map((r) => {
                        const confirming = confirmDeleteId === r.id
                        const busyDeleting = deletingId === r.id
                        return (
                          <li
                            key={r.id}
                            className="rounded-lg border p-3 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-sm truncate">
                                  {r.name}
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {r.address}
                                </p>
                                <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                                  {r.reviewCount}{' '}
                                  {r.reviewCount === 1 ? 'reseña' : 'reseñas'} ·{' '}
                                  {r.lat.toFixed(4)}, {r.lng.toFixed(4)}
                                </p>
                              </div>
                              {!confirming && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => startEditing(r)}
                                    className="h-8 px-2.5 text-xs"
                                  >
                                    <Pencil className="size-3.5" />
                                    Editar
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setConfirmDeleteId(r.id)}
                                    className="h-8 px-2 text-destructive border-destructive/40 hover:bg-destructive/10"
                                    aria-label={`Borrar ${r.name}`}
                                  >
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                </div>
                              )}
                            </div>

                            {confirming && (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-2.5">
                                <span className="text-xs text-destructive">
                                  ¿Borrar «{r.name}»
                                  {r.reviewCount > 0
                                    ? ` y sus ${r.reviewCount} ${r.reviewCount === 1 ? 'reseña' : 'reseñas'}`
                                    : ''}
                                  ?
                                </span>
                                <div className="flex gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    onClick={() => setConfirmDeleteId(null)}
                                    disabled={busyDeleting}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    className="h-7 text-xs"
                                    onClick={() => void handleDeleteRestaurant(r)}
                                    disabled={busyDeleting}
                                  >
                                    {busyDeleting ? 'Borrando...' : 'Sí, borrar'}
                                  </Button>
                                </div>
                              </div>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </>
              )}
            </TabsContent>

            <TabsContent value="users" className="pt-3 space-y-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                <Input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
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
                <ul className="space-y-2 max-h-[50vh] overflow-y-auto bm-scroll pr-1">
                  {filteredUsers.map((u) => {
                    const busy = togglingUserId === u.id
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
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}
