'use client'

import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  ArrowLeft,
  Bell,
  Check,
  Gem,
  Loader2,
  MapPin,
  Pencil,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react'
import dynamic from 'next/dynamic'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PickerFocus } from '@/components/map-picker'
import { RatingInput, StarDisplay } from '@/components/star-rating'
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
import { Textarea } from '@/components/ui/textarea'
import { UserBadges } from '@/components/user-badges'
import { useToast } from '@/hooks/use-toast'
import { CRITERIA, overallFromRatings } from '@/lib/criteria'
import type { RatingsMap } from '@/lib/criteria'
import { BADAJOZ_ZONE_PRESETS, isWithinBadajozProvince } from '@/lib/geo'
import { normalizeText } from '@/lib/text'
import type {
  AdminReviewItem,
  AdminUserItem,
  PendingRestaurantItem,
  RestaurantWithReviews,
  UserProfile,
} from '@/lib/types'

const MapPicker = dynamic(() => import('@/components/map-picker'), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-muted/40">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  ),
})

export type AdminTab = 'pending' | 'restaurants' | 'reviews' | 'users'

interface AdminEsmeraldaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentUser: UserProfile | null
  restaurants: RestaurantWithReviews[]
  activeTab: AdminTab
  onActiveTabChange: (tab: AdminTab) => void
  initialRestaurantId: string | null
  onUpdated: (deletedRestaurantId?: string) => Promise<void>
}

async function fetchAdminBundle(pin?: string | null) {
  const payload = JSON.stringify(pin ? { pin } : {})
  const headers = { 'Content-Type': 'application/json' }

  const [usersRes, pendingRes, reviewsRes] = await Promise.all([
    fetch('/api/admin/users', { method: 'POST', headers, body: payload }),
    fetch('/api/admin/pending-restaurants', {
      method: 'POST',
      headers,
      body: payload,
    }),
    fetch('/api/admin/reviews', { method: 'POST', headers, body: payload }),
  ])

  const [usersData, pendingData, reviewsData] = (await Promise.all([
    usersRes.json().catch(() => ({})),
    pendingRes.json().catch(() => ({})),
    reviewsRes.json().catch(() => ({})),
  ])) as [
    { users?: AdminUserItem[]; error?: string },
    { pending?: PendingRestaurantItem[]; error?: string },
    { reviews?: AdminReviewItem[]; error?: string },
  ]

  if (!usersRes.ok || !usersData.users) {
    throw new Error(usersData.error ?? 'No se pudo acceder al panel')
  }
  if (!pendingRes.ok || !pendingData.pending) {
    throw new Error(
      pendingData.error ?? 'No se pudieron cargar las solicitudes pendientes',
    )
  }
  if (!reviewsRes.ok || !reviewsData.reviews) {
    throw new Error(reviewsData.error ?? 'No se pudieron cargar las reseñas')
  }

  return {
    users: usersData.users,
    pending: pendingData.pending,
    reviews: reviewsData.reviews,
  }
}

export function AdminEsmeraldaDialog({
  open,
  onOpenChange,
  currentUser,
  restaurants,
  activeTab,
  onActiveTabChange,
  initialRestaurantId,
  onUpdated,
}: AdminEsmeraldaDialogProps) {
  const { toast } = useToast()
  const isSessionAdmin = Boolean(currentUser?.isAdmin)

  const [pin, setPin] = useState('')
  const [unlockedPin, setUnlockedPin] = useState<string | null>(null)
  const [bundleLoaded, setBundleLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const restaurantsRef = useRef<RestaurantWithReviews[]>(restaurants)
  useEffect(() => {
    restaurantsRef.current = restaurants
  }, [restaurants])

  const isUnlocked = isSessionAdmin || unlockedPin !== null

  // Datos cargados en el panel
  const [users, setUsers] = useState<AdminUserItem[]>([])
  const [pending, setPending] = useState<PendingRestaurantItem[]>([])
  const [reviews, setReviews] = useState<AdminReviewItem[]>([])

  // Pestaña Solicitudes pendientes
  const [reviewingPendingId, setReviewingPendingId] = useState<string | null>(null)
  const [pendingName, setPendingName] = useState('')
  const [pendingAddress, setPendingAddress] = useState('')
  const [pendingCoords, setPendingCoords] = useState<{
    lat: number
    lng: number
  } | null>(null)
  const [pendingFocus, setPendingFocus] = useState<PickerFocus | null>(null)
  const [confirmRejectId, setConfirmRejectId] = useState<string | null>(null)
  const [decidingPendingId, setDecidingPendingId] = useState<string | null>(null)

  // Pestaña Locales aprobados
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

  // Pestaña Reseñas
  const [reviewSearch, setReviewSearch] = useState('')
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null)
  const [editRevRatings, setEditRevRatings] = useState<RatingsMap>({})
  const [editRevComment, setEditRevComment] = useState('')
  const [editRevError, setEditRevError] = useState<string | null>(null)
  const [savingReview, setSavingReview] = useState(false)
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<string | null>(
    null,
  )
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null)

  // Pestaña Usuarios (Esmeralda + Admin)
  const [userSearch, setUserSearch] = useState('')
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null)
  const [togglingAdminId, setTogglingAdminId] = useState<string | null>(null)

  const startEditingRestaurant = (r: RestaurantWithReviews) => {
    setEditingId(r.id)
    setEditName(r.name)
    setEditAddress(r.address)
    setEditCoords({ lat: r.lat, lng: r.lng })
    setEditFocus(null)
    setConfirmDeleteId(null)
  }

  const clearEditingRestaurant = () => {
    setEditingId(null)
    setEditName('')
    setEditAddress('')
    setEditCoords(null)
    setEditFocus(null)
    setConfirmDeleteId(null)
  }

  const startReviewingPending = (item: PendingRestaurantItem) => {
    setReviewingPendingId(item.id)
    setPendingName(item.name)
    setPendingAddress(item.address)
    setPendingCoords({ lat: item.lat, lng: item.lng })
    setPendingFocus(null)
    setConfirmRejectId(null)
  }

  const clearReviewingPending = () => {
    setReviewingPendingId(null)
    setPendingName('')
    setPendingAddress('')
    setPendingCoords(null)
    setPendingFocus(null)
    setConfirmRejectId(null)
  }

  const startEditingReview = (rev: AdminReviewItem) => {
    setEditingReviewId(rev.id)
    setEditRevRatings({ ...rev.ratings })
    setEditRevComment(rev.comment)
    setEditRevError(null)
    setConfirmDeleteReviewId(null)
  }

  const clearEditingReview = () => {
    setEditingReviewId(null)
    setEditRevRatings({})
    setEditRevComment('')
    setEditRevError(null)
    setConfirmDeleteReviewId(null)
  }

  // Si ya has iniciado sesión con cuenta de administrador, carga los datos automáticamente al abrir.
  useEffect(() => {
    if (!open || !isSessionAdmin) return
    let active = true
    fetchAdminBundle(null)
      .then((bundle) => {
        if (!active) return
        setUsers(bundle.users)
        setPending(bundle.pending)
        setReviews(bundle.reviews)
        setError(null)
        if (initialRestaurantId) {
          const target = restaurantsRef.current.find(
            (r) => r.id === initialRestaurantId,
          )
          if (target) {
            setEditingId(target.id)
            setEditName(target.name)
            setEditAddress(target.address)
            setEditCoords({ lat: target.lat, lng: target.lng })
            setEditFocus(null)
          }
        }
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'No se pudieron cargar los datos')
      })
      .finally(() => {
        if (active) setBundleLoaded(true)
      })
    return () => {
      active = false
    }
  }, [open, isSessionAdmin, initialRestaurantId])

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPin('')
      setUnlockedPin(null)
      setBundleLoaded(false)
      setUserSearch('')
      setRestaurantSearch('')
      setReviewSearch('')
      clearEditingRestaurant()
      clearReviewingPending()
      clearEditingReview()
      setError(null)
      setLoading(false)
      setTogglingUserId(null)
      setTogglingAdminId(null)
      setSavingRestaurant(false)
      setDeletingId(null)
      setDecidingPendingId(null)
      setSavingReview(false)
      setDeletingReviewId(null)
    }
    onOpenChange(nextOpen)
  }

  const refreshAdminLists = async () => {
    try {
      const bundle = await fetchAdminBundle(unlockedPin)
      setUsers(bundle.users)
      setPending(bundle.pending)
      setReviews(bundle.reviews)
    } catch {
      // Mantiene los datos actuales si falla el refresco silencioso.
    }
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
      const candidatePin = pin.trim()
      const bundle = await fetchAdminBundle(candidatePin)
      setUnlockedPin(candidatePin)
      setUsers(bundle.users)
      setPending(bundle.pending)
      setReviews(bundle.reviews)
      setBundleLoaded(true)
      if (activeTab === 'restaurants' && initialRestaurantId) {
        const target = restaurantsRef.current.find(
          (r) => r.id === initialRestaurantId,
        )
        if (target) startEditingRestaurant(target)
      }
      setPin('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inténtalo de nuevo')
    } finally {
      setLoading(false)
    }
  }

  const handleDecision = async (
    item: PendingRestaurantItem,
    decision: 'approve' | 'reject',
    overrides?: { name: string; address: string; lat: number; lng: number },
  ) => {
    if (decision === 'approve' && overrides) {
      if (overrides.name.trim().length < 2 || overrides.address.trim().length < 4) {
        toast({
          title: 'Faltan datos',
          description: 'Introduce un nombre y una dirección válidos',
          variant: 'destructive',
        })
        return
      }
      if (!isWithinBadajozProvince(overrides.lat, overrides.lng)) {
        toast({
          title: 'Fuera de la provincia de Badajoz',
          description: 'Marca un punto dentro de Badajoz o su provincia',
          variant: 'destructive',
        })
        return
      }
    }

    setDecidingPendingId(item.id)
    try {
      const res = await fetch(`/api/admin/restaurants/${item.id}/decision`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(unlockedPin ? { pin: unlockedPin } : {}),
          decision,
          ...(overrides
            ? {
                name: overrides.name.trim(),
                address: overrides.address.trim(),
                lat: overrides.lat,
                lng: overrides.lng,
              }
            : {}),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(data.error ?? 'No se pudo procesar la solicitud')
      }

      setPending((prev) => prev.filter((p) => p.id !== item.id))
      if (reviewingPendingId === item.id) clearReviewingPending()
      setConfirmRejectId(null)
      toast({
        title:
          decision === 'approve'
            ? 'Hamburguesería aceptada'
            : 'Solicitud rechazada',
        description:
          decision === 'approve'
            ? `«${overrides?.name.trim() ?? item.name}» ya aparece en el mapa`
            : `«${item.name}» se ha descartado`,
      })
      await onUpdated()
    } catch (err) {
      toast({
        title: 'Aviso',
        description: err instanceof Error ? err.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
      await refreshAdminLists()
      await onUpdated()
    } finally {
      setDecidingPendingId(null)
    }
  }

  const handleSaveRestaurant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingId || !editCoords) return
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
          ...(unlockedPin ? { pin: unlockedPin } : {}),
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
      clearEditingRestaurant()
      await onUpdated()
      await refreshAdminLists()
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
    setDeletingId(target.id)
    try {
      const res = await fetch(`/api/admin/restaurants/${target.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(unlockedPin ? { pin: unlockedPin } : {}),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(data.error ?? 'No se pudo borrar el local')
      }
      toast({
        title: 'Hamburguesería eliminada',
        description: `${target.name} se ha quitado del mapa`,
      })
      if (editingId === target.id) clearEditingRestaurant()
      setConfirmDeleteId(null)
      await onUpdated(target.id)
      await refreshAdminLists()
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

  const handleSaveReviewEdit = async (e: React.FormEvent, rev: AdminReviewItem) => {
    e.preventDefault()
    const allRated = CRITERIA.every((c) => (editRevRatings[c.id] ?? 0) >= 1)
    if (!allRated) {
      setEditRevError('Puntúa todos los ámbitos con estrellas')
      return
    }
    if (editRevComment.trim().length < 3) {
      setEditRevError('Escribe una opinión un poco más detallada')
      return
    }
    setEditRevError(null)
    setSavingReview(true)
    try {
      const res = await fetch(`/api/reviews/${rev.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(unlockedPin ? { pin: unlockedPin } : {}),
          ratings: editRevRatings,
          comment: editRevComment.trim(),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(data.error ?? 'No se pudo actualizar la reseña')
      }
      toast({
        title: 'Reseña modificada',
        description: `Se actualizó la opinión en ${rev.restaurantName}`,
      })
      clearEditingReview()
      await onUpdated()
      await refreshAdminLists()
    } catch (err) {
      toast({
        title: 'Error al guardar',
        description: err instanceof Error ? err.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setSavingReview(false)
    }
  }

  const handleDeleteReview = async (rev: AdminReviewItem) => {
    setDeletingReviewId(rev.id)
    try {
      const res = await fetch(`/api/reviews/${rev.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(unlockedPin ? { pin: unlockedPin } : {}),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(data.error ?? 'No se pudo borrar la reseña')
      }
      setReviews((prev) => prev.filter((item) => item.id !== rev.id))
      setConfirmDeleteReviewId(null)
      if (editingReviewId === rev.id) clearEditingReview()
      toast({
        title: 'Reseña borrada',
        description: `Eliminada de ${rev.restaurantName}`,
      })
      await onUpdated()
      await refreshAdminLists()
    } catch (err) {
      toast({
        title: 'No se pudo borrar',
        description: err instanceof Error ? err.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setDeletingReviewId(null)
    }
  }

  const handleToggleEsmeralda = async (target: AdminUserItem) => {
    const nextValue = !target.isEsmeralda
    setTogglingUserId(target.id)
    try {
      const res = await fetch(`/api/admin/users/${target.id}/esmeralda`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(unlockedPin ? { pin: unlockedPin } : {}),
          isEsmeralda: nextValue,
        }),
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

  const handleToggleAdmin = async (
    targetId: string,
    targetLabel: string,
    nextValue: boolean,
  ) => {
    setTogglingAdminId(targetId)
    try {
      const res = await fetch(`/api/admin/users/${targetId}/admin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(unlockedPin ? { pin: unlockedPin } : {}),
          isAdmin: nextValue,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(data.error ?? 'No se pudo actualizar el permiso')
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === targetId ? { ...u, isAdmin: nextValue } : u)),
      )
      toast({
        title: nextValue
          ? 'Permiso de administrador activado'
          : 'Permiso de administrador retirado',
        description: targetLabel,
      })
      await onUpdated()
    } catch (err) {
      toast({
        title: 'No se pudo actualizar',
        description: err instanceof Error ? err.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setTogglingAdminId(null)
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

  const filteredReviews = useMemo(() => {
    const q = normalizeText(reviewSearch)
    if (!q) return reviews
    return reviews.filter(
      (rev) =>
        normalizeText(rev.restaurantName).includes(q) ||
        normalizeText(rev.author).includes(q) ||
        normalizeText(rev.comment).includes(q),
    )
  }, [reviews, reviewSearch])

  const editingRestaurant = editingId
    ? restaurants.find((r) => r.id === editingId) ?? null
    : null

  const reviewingPending = reviewingPendingId
    ? pending.find((p) => p.id === reviewingPendingId) ?? null
    : null

  const editOutsideProvince =
    editCoords !== null &&
    !isWithinBadajozProvince(editCoords.lat, editCoords.lng)

  const pendingOutsideProvince =
    pendingCoords !== null &&
    !isWithinBadajozProvince(pendingCoords.lat, pendingCoords.lng)

  const editRevPreview = overallFromRatings(editRevRatings)

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto bm-scroll">
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2">
            <Shield className="size-5 text-emerald-400" />
            Panel de administrador
          </DialogTitle>
          <DialogDescription>
            {isUnlocked
              ? 'Control total: aprueba o rechaza locales propuestos, edita ubicaciones o borra locales cerrados, modera reseñas y gestiona administradores y rango Esmeralda.'
              : 'Introduce tu código maestro (ADMIN_PIN) o inicia sesión con una cuenta de administrador.'}
          </DialogDescription>
        </DialogHeader>

        {!isUnlocked ? (
          <form onSubmit={handleUnlock} className="space-y-3">
            <Input
              type="password"
              value={pin}
              onChange={(e) => {
                setError(null)
                setPin(e.target.value)
              }}
              placeholder="Código maestro (ADMIN_PIN)"
              aria-label="Código maestro de administrador"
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
        ) : !bundleLoaded ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-primary" />
            Cargando panel de administrador...
          </div>
        ) : (
          <div className="space-y-3">
            {currentUser && !currentUser.isAdmin && unlockedPin && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2.5">
                <p className="text-xs text-emerald-200 flex-1 min-w-[200px]">
                  Activa el permiso de <strong>Administrador</strong> en tu cuenta (
                  <strong>@{currentUser.username}</strong>) para recibir la campana
                  de avisos de nuevos locales y entrar sin volver a escribir el
                  código.
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
                  disabled={togglingAdminId === currentUser.id}
                  onClick={() =>
                    void handleToggleAdmin(
                      currentUser.id,
                      `${currentUser.displayName} (@${currentUser.username})`,
                      true,
                    )
                  }
                >
                  {togglingAdminId === currentUser.id ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="size-3.5" />
                  )}
                  Hacer mi cuenta Admin
                </Button>
              </div>
            )}

            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            <Tabs
              value={activeTab}
              onValueChange={(v) => {
                onActiveTabChange(v as AdminTab)
                setConfirmDeleteId(null)
                setConfirmRejectId(null)
                setConfirmDeleteReviewId(null)
              }}
            >
              <TabsList className="w-full grid grid-cols-2 sm:grid-cols-4 h-auto gap-1 p-1">
                <TabsTrigger value="pending" className="text-xs gap-1.5 py-1.5">
                  <Bell className="size-3.5" />
                  Solicitudes
                  {pending.length > 0 && (
                    <span className="rounded-full bg-amber-500 text-black font-bold px-1.5 py-0 text-[10px] leading-4 tabular-nums">
                      {pending.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="restaurants" className="text-xs py-1.5">
                  Locales ({restaurants.length})
                </TabsTrigger>
                <TabsTrigger value="reviews" className="text-xs py-1.5">
                  Reseñas ({reviews.length})
                </TabsTrigger>
                <TabsTrigger value="users" className="text-xs py-1.5">
                  Usuarios ({users.length})
                </TabsTrigger>
              </TabsList>

              {/* SOLICITUDES PENDIENTES DE NUEVOS LOCALES */}
              <TabsContent value="pending" className="pt-3 space-y-3">
                {reviewingPending && pendingCoords ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void handleDecision(reviewingPending, 'approve', {
                        name: pendingName,
                        address: pendingAddress,
                        lat: pendingCoords.lat,
                        lng: pendingCoords.lng,
                      })
                    }}
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={clearReviewingPending}
                        className="h-8 px-2"
                      >
                        <ArrowLeft className="size-4" />
                        Volver a solicitudes
                      </Button>
                      <span className="text-xs text-muted-foreground">
                        {reviewingPending.submittedByName
                          ? `Propuesto por ${reviewingPending.submittedByName}`
                          : 'Propuesto por un visitante'}
                      </span>
                    </div>

                    <p className="text-xs text-amber-200 rounded-md border border-amber-400/30 bg-amber-400/10 px-3 py-2">
                      Comprueba el nombre, la dirección y el pin en el mapa antes de
                      publicarlo. Puedes corregir cualquier detalle antes de aceptar.
                    </p>

                    <div className="space-y-1.5">
                      <Label htmlFor="pending-edit-name">Nombre</Label>
                      <Input
                        id="pending-edit-name"
                        value={pendingName}
                        onChange={(e) => setPendingName(e.target.value)}
                        maxLength={80}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pending-edit-address">Dirección</Label>
                      <Input
                        id="pending-edit-address"
                        value={pendingAddress}
                        onChange={(e) => setPendingAddress(e.target.value)}
                        maxLength={160}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Ubicación propuesta (puedes moverla pulsando)</Label>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPendingFocus({
                              lat: reviewingPending.lat,
                              lng: reviewingPending.lng,
                              zoom: 16,
                              key: Date.now(),
                            })
                          }
                          className="rounded-full border border-primary/50 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary"
                        >
                          Pin propuesto
                        </button>
                        {BADAJOZ_ZONE_PRESETS.map((zone) => (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() =>
                              setPendingFocus({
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
                          key={reviewingPending.id}
                          value={pendingCoords}
                          onChange={setPendingCoords}
                          focus={pendingFocus}
                          initialCenter={{
                            lat: reviewingPending.lat,
                            lng: reviewingPending.lng,
                          }}
                          initialZoom={16}
                        />
                      </div>

                      <p
                        className={
                          pendingOutsideProvince
                            ? 'text-xs text-destructive flex items-center gap-1'
                            : 'text-xs text-muted-foreground flex items-center gap-1'
                        }
                      >
                        <MapPin className="size-3 shrink-0" />
                        {pendingOutsideProvince
                          ? 'Ese punto está fuera de la provincia de Badajoz.'
                          : `Ubicación: ${pendingCoords.lat.toFixed(5)}, ${pendingCoords.lng.toFixed(5)}`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {confirmRejectId === reviewingPending.id ? (
                        <div className="flex items-center gap-2 w-full rounded-md border border-destructive/50 bg-destructive/10 p-2.5">
                          <span className="text-xs text-destructive flex-1">
                            ¿Rechazar y descartar «{reviewingPending.name}»?
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmRejectId(null)}
                            disabled={decidingPendingId === reviewingPending.id}
                          >
                            Cancelar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              void handleDecision(reviewingPending, 'reject')
                            }
                            disabled={decidingPendingId === reviewingPending.id}
                          >
                            {decidingPendingId === reviewingPending.id
                              ? 'Rechazando...'
                              : 'Sí, rechazar'}
                          </Button>
                        </div>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={decidingPendingId === reviewingPending.id}
                            onClick={() => setConfirmRejectId(reviewingPending.id)}
                            className="text-destructive border-destructive/40 hover:bg-destructive/10"
                          >
                            <X className="size-3.5" />
                            Rechazar
                          </Button>
                          <Button
                            type="submit"
                            size="sm"
                            disabled={
                              decidingPendingId === reviewingPending.id ||
                              pendingOutsideProvince
                            }
                            className="bg-emerald-600 hover:bg-emerald-500 text-white"
                          >
                            {decidingPendingId === reviewingPending.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Check className="size-3.5" />
                            )}
                            Aprobar y publicar
                          </Button>
                        </>
                      )}
                    </div>
                  </form>
                ) : pending.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    No hay locales pendientes de revisión. Cuando cualquier persona
                    añada una hamburguesería nueva, te aparecerá aquí y en la campana
                    de notificaciones.
                  </div>
                ) : (
                  <ul className="space-y-2.5 max-h-[52vh] overflow-y-auto bm-scroll pr-1">
                    {pending.map((item) => {
                      const createdDate = new Date(item.createdAt)
                      const dateLabel = Number.isNaN(createdDate.getTime())
                        ? ''
                        : format(createdDate, "d MMM yyyy 'a las' HH:mm", {
                            locale: es,
                          })
                      const busy = decidingPendingId === item.id
                      const confirmingReject = confirmRejectId === item.id

                      return (
                        <li
                          key={item.id}
                          className="rounded-lg border border-amber-400/35 bg-amber-400/5 p-3 space-y-2.5"
                        >
                          <div className="space-y-0.5">
                            <p className="font-semibold text-sm">{item.name}</p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <MapPin className="size-3 shrink-0" />
                              {item.address}
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {item.submittedByName
                                ? `Propuesto por ${item.submittedByName}`
                                : 'Propuesto por un visitante'}
                              {dateLabel ? ` · ${dateLabel}` : ''} ·{' '}
                              {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                            </p>
                          </div>

                          {confirmingReject ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-2.5">
                              <span className="text-xs text-destructive">
                                ¿Rechazar y descartar «{item.name}»?
                              </span>
                              <div className="flex gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={() => setConfirmRejectId(null)}
                                  disabled={busy}
                                >
                                  Cancelar
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  className="h-7 text-xs"
                                  onClick={() => void handleDecision(item, 'reject')}
                                  disabled={busy}
                                >
                                  {busy ? 'Rechazando...' : 'Sí, rechazar'}
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                disabled={busy}
                                onClick={() => void handleDecision(item, 'approve')}
                                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white"
                              >
                                {busy ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : (
                                  <Check className="size-3.5" />
                                )}
                                Aceptar
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => startReviewingPending(item)}
                                className="h-8 text-xs"
                              >
                                <MapPin className="size-3.5" />
                                Ver / ajustar en mapa
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => setConfirmRejectId(item.id)}
                                className="h-8 text-xs text-destructive border-destructive/40 hover:bg-destructive/10 ml-auto"
                              >
                                <X className="size-3.5" />
                                Rechazar
                              </Button>
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </TabsContent>

              {/* LOCALES PUBLICADOS (EDITAR UBICACIÓN / BORRAR CERRADOS) */}
              <TabsContent value="restaurants" className="pt-3 space-y-3">
                {editingRestaurant && editCoords ? (
                  <form onSubmit={handleSaveRestaurant} className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={clearEditingRestaurant}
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
                              : ''}{' '}
                            definitivamente?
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
                            onClick={() =>
                              setConfirmDeleteId(editingRestaurant.id)
                            }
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
                              onClick={clearEditingRestaurant}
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
                              {savingRestaurant
                                ? 'Guardando...'
                                : 'Guardar cambios'}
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
                                      onClick={() => startEditingRestaurant(r)}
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
                                      onClick={() =>
                                        void handleDeleteRestaurant(r)
                                      }
                                      disabled={busyDeleting}
                                    >
                                      {busyDeleting
                                        ? 'Borrando...'
                                        : 'Sí, borrar'}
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

              {/* RESEÑAS (EDITAR / BORRAR CUALQUIER RESEÑA) */}
              <TabsContent value="reviews" className="pt-3 space-y-3">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    value={reviewSearch}
                    onChange={(e) => setReviewSearch(e.target.value)}
                    placeholder="Buscar por local, autor o texto de la reseña..."
                    className="pl-8"
                    aria-label="Buscar reseña para editar o borrar"
                  />
                </div>

                {filteredReviews.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    {reviews.length === 0
                      ? 'Todavía no se ha publicado ninguna reseña.'
                      : 'Ninguna reseña coincide con esa búsqueda.'}
                  </div>
                ) : (
                  <ul className="space-y-2.5 max-h-[52vh] overflow-y-auto bm-scroll pr-1">
                    {filteredReviews.map((rev) => {
                      const createdDate = new Date(rev.createdAt)
                      const dateLabel = Number.isNaN(createdDate.getTime())
                        ? ''
                        : format(createdDate, 'd MMM yyyy', { locale: es })
                      const isEditing = editingReviewId === rev.id
                      const confirmingDelete = confirmDeleteReviewId === rev.id
                      const busyDeleting = deletingReviewId === rev.id

                      return (
                        <li
                          key={rev.id}
                          className="rounded-lg border p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-primary">
                                  {rev.restaurantName}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  · {rev.author}
                                </span>
                                <UserBadges
                                  reviewCount={rev.authorReviewCount}
                                  isEsmeralda={rev.authorIsEsmeralda}
                                  compact
                                />
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                                <StarDisplay rating={rev.overall} size={11} />
                                <strong className="text-foreground">
                                  {rev.overall.toFixed(1)}
                                </strong>
                                {dateLabel && <span>· {dateLabel}</span>}
                              </div>
                            </div>

                            {!isEditing && !confirmingDelete && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => startEditingReview(rev)}
                                  className="h-7 px-2 text-xs"
                                >
                                  <Pencil className="size-3" />
                                  Editar
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setConfirmDeleteReviewId(rev.id)}
                                  className="h-7 px-2 text-destructive border-destructive/40 hover:bg-destructive/10"
                                  aria-label={`Borrar reseña de ${rev.author}`}
                                >
                                  <Trash2 className="size-3" />
                                </Button>
                              </div>
                            )}
                          </div>

                          {isEditing ? (
                            <form
                              onSubmit={(e) => void handleSaveReviewEdit(e, rev)}
                              className="space-y-2 pt-1"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {CRITERIA.map((c) => (
                                  <div
                                    key={c.id}
                                    className="rounded border px-2 py-1 bg-background/50 space-y-0.5"
                                  >
                                    <span className="text-[11px] font-medium block">
                                      {c.label}
                                      {c.weight > 1 ? ` (×${c.weight})` : ''}
                                    </span>
                                    <RatingInput
                                      label={c.label}
                                      value={editRevRatings[c.id] ?? 0}
                                      onChange={(v) => {
                                        setEditRevError(null)
                                        setEditRevRatings((prev) => ({
                                          ...prev,
                                          [c.id]: v,
                                        }))
                                      }}
                                      size={14}
                                    />
                                  </div>
                                ))}
                              </div>
                              {editRevPreview !== null && (
                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                  Nueva media:{' '}
                                  <strong className="text-foreground">
                                    {editRevPreview.toFixed(1)}
                                  </strong>
                                </p>
                              )}
                              <Textarea
                                value={editRevComment}
                                onChange={(e) => {
                                  setEditRevError(null)
                                  setEditRevComment(e.target.value)
                                }}
                                rows={3}
                                maxLength={600}
                                aria-label="Editar texto de la reseña"
                              />
                              {editRevError && (
                                <p className="text-xs text-destructive" role="alert">
                                  {editRevError}
                                </p>
                              )}
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={clearEditingReview}
                                  disabled={savingReview}
                                >
                                  Cancelar
                                </Button>
                                <Button
                                  type="submit"
                                  size="sm"
                                  className="h-7 text-xs"
                                  disabled={savingReview}
                                >
                                  {savingReview ? (
                                    <Loader2 className="size-3 animate-spin" />
                                  ) : (
                                    <Save className="size-3" />
                                  )}
                                  Guardar
                                </Button>
                              </div>
                            </form>
                          ) : (
                            <p className="text-xs text-muted-foreground leading-relaxed break-words">
                              {rev.comment}
                            </p>
                          )}

                          {confirmingDelete && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-2.5">
                              <span className="text-xs text-destructive">
                                ¿Borrar esta reseña de {rev.author}?
                              </span>
                              <div className="flex gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={() => setConfirmDeleteReviewId(null)}
                                  disabled={busyDeleting}
                                >
                                  Cancelar
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  className="h-7 text-xs"
                                  onClick={() => void handleDeleteReview(rev)}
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
              </TabsContent>

              {/* USUARIOS (ADMINISTRADORES Y RANGO ESMERALDA) */}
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
                      ? 'Todavía no hay usuarios registrados. Crea primero tu cuenta en «Entrar» y aparecerás aquí.'
                      : 'Ningún usuario coincide con esa búsqueda.'}
                  </div>
                ) : (
                  <ul className="space-y-2 max-h-[50vh] overflow-y-auto bm-scroll pr-1">
                    {filteredUsers.map((u) => {
                      const busyEsmeralda = togglingUserId === u.id
                      const busyAdmin = togglingAdminId === u.id
                      return (
                        <li
                          key={u.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border p-3"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-sm truncate">
                                {u.displayName}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                @{u.username}
                              </span>
                              {u.isAdmin && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-400/50 bg-emerald-400/15 px-1.5 py-0 text-[10px] font-semibold text-emerald-300">
                                  <Shield className="size-2.5" />
                                  Admin
                                </span>
                              )}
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

                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            <Button
                              type="button"
                              size="sm"
                              variant={u.isEsmeralda ? 'outline' : 'default'}
                              disabled={busyEsmeralda}
                              onClick={() => void handleToggleEsmeralda(u)}
                              className={
                                u.isEsmeralda
                                  ? 'h-8 text-xs border-emerald-400/50 text-emerald-300 hover:bg-emerald-400/10'
                                  : 'h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white'
                              }
                            >
                              {busyEsmeralda ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Gem className="size-3.5" />
                              )}
                              {u.isEsmeralda ? 'Quitar Esmeralda' : 'Esmeralda'}
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busyAdmin}
                              onClick={() =>
                                void handleToggleAdmin(
                                  u.id,
                                  `${u.displayName} (@${u.username})`,
                                  !u.isAdmin,
                                )
                              }
                              className={
                                u.isAdmin
                                  ? 'h-8 text-xs border-amber-400/50 text-amber-300 hover:bg-amber-400/10'
                                  : 'h-8 text-xs'
                              }
                            >
                              {busyAdmin ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <ShieldCheck className="size-3.5" />
                              )}
                              {u.isAdmin ? 'Quitar Admin' : 'Hacer Admin'}
                            </Button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </TabsContent>
            </Tabs>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
