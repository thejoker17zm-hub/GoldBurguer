'use client'

import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  ExternalLink,
  Loader2,
  LogIn,
  MapPin,
  MessageSquarePlus,
  Pencil,
  Save,
  Send,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react'
import { useState } from 'react'
import { RestaurantBadges } from '@/components/restaurant-badges'
import { RatingInput, StarDisplay } from '@/components/star-rating'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { UserBadges } from '@/components/user-badges'
import { useToast } from '@/hooks/use-toast'
import { CRITERIA, overallFromRatings } from '@/lib/criteria'
import type { RatingsMap } from '@/lib/criteria'
import type { RestaurantWithReviews, ReviewData, UserProfile } from '@/lib/types'

interface RestaurantDetailSheetProps {
  restaurant: RestaurantWithReviews | null
  open: boolean
  onOpenChange: (open: boolean) => void
  currentUser: UserProfile | null
  onRequestAuth: (mode: 'login' | 'register') => void
  onOpenAdminForRestaurant: (restaurantId: string) => void
  onReviewAdded: () => Promise<void>
}

export function RestaurantDetailSheet({
  restaurant,
  open,
  onOpenChange,
  currentUser,
  onRequestAuth,
  onOpenAdminForRestaurant,
  onReviewAdded,
}: RestaurantDetailSheetProps) {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState<'reviews' | 'write'>('reviews')
  const [ratings, setRatings] = useState<RatingsMap>({})
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Edición y borrado de reseñas (autor o administrador)
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null)
  const [editRatings, setEditRatings] = useState<RatingsMap>({})
  const [editComment, setEditComment] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<string | null>(
    null,
  )
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setActiveTab('reviews')
      setFormError(null)
      setEditingReviewId(null)
      setEditError(null)
      setConfirmDeleteReviewId(null)
    }
    onOpenChange(nextOpen)
  }

  if (!restaurant) return null

  const allRated = CRITERIA.every((c) => (ratings[c.id] ?? 0) >= 1)
  const previewOverall = overallFromRatings(ratings)
  const editAllRated = CRITERIA.every((c) => (editRatings[c.id] ?? 0) >= 1)
  const editPreviewOverall = overallFromRatings(editRatings)
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${restaurant.lat},${restaurant.lng}`)}`

  const startEditReview = (rev: ReviewData) => {
    setEditingReviewId(rev.id)
    setEditRatings({ ...rev.ratings })
    setEditComment(rev.comment)
    setEditError(null)
    setConfirmDeleteReviewId(null)
  }

  const cancelEditReview = () => {
    setEditingReviewId(null)
    setEditRatings({})
    setEditComment('')
    setEditError(null)
  }

  const handleSaveReviewEdit = async (e: React.FormEvent, reviewId: string) => {
    e.preventDefault()
    if (!editAllRated) {
      setEditError('Puntúa todos los ámbitos con estrellas')
      return
    }
    if (editComment.trim().length < 3) {
      setEditError('Escribe una opinión un poco más detallada')
      return
    }
    setEditError(null)
    setSavingEdit(true)
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ratings: editRatings,
          comment: editComment.trim(),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error ?? 'No se pudo actualizar la reseña')

      toast({
        title: 'Reseña actualizada',
        description: 'La media de la hamburguesería se ha recalculado',
      })
      cancelEditReview()
      await onReviewAdded()
    } catch (error) {
      toast({
        title: 'No se pudo guardar',
        description: error instanceof Error ? error.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDeleteReview = async (reviewId: string) => {
    setDeletingReviewId(reviewId)
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: 'DELETE',
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error ?? 'No se pudo borrar la reseña')

      toast({
        title: 'Reseña eliminada',
        description: 'La valoración y los rangos se han actualizado',
      })
      setConfirmDeleteReviewId(null)
      if (editingReviewId === reviewId) cancelEditReview()
      await onReviewAdded()
    } catch (error) {
      toast({
        title: 'No se pudo borrar',
        description: error instanceof Error ? error.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setDeletingReviewId(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) {
      onRequestAuth('login')
      return
    }
    if (!allRated) {
      setFormError('Puntúa todos los ámbitos con estrellas')
      return
    }
    if (comment.trim().length < 3) {
      setFormError('Escribe una opinión un poco más detallada')
      return
    }
    setFormError(null)
    setSubmitting(true)
    try {
      const res = await fetch(`/api/restaurants/${restaurant.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ratings,
          comment: comment.trim(),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error ?? 'No se pudo publicar la reseña')

      toast({
        title: 'Reseña publicada',
        description: 'Gracias por tu valoración · ya suma para tu rango',
      })
      setRatings({})
      setComment('')
      setActiveTab('reviews')
      await onReviewAdded()
    } catch (error) {
      toast({
        title: 'Ups, algo salió mal',
        description: error instanceof Error ? error.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md p-0 flex flex-col gap-0 h-dvh overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-y-auto bm-scroll flex flex-col">
          <SheetHeader className="p-5 pr-10 pb-4 bg-secondary/60 border-b">
            <SheetTitle className="text-xl leading-tight">
              {restaurant.name}
            </SheetTitle>
            <SheetDescription className="flex items-start gap-1.5 text-sm">
              <MapPin className="size-3.5 shrink-0 mt-0.5" />
              <span>{restaurant.address}</span>
            </SheetDescription>
            <div className="pt-0.5">
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <ExternalLink className="size-3" />
                Cómo llegar en Google Maps
              </a>
            </div>

            <div className="flex items-center gap-2.5 pt-1.5">
              <span className="text-3xl font-bold tabular-nums">
                {restaurant.avgRating !== null
                  ? restaurant.avgRating.toFixed(1)
                  : '–'}
              </span>
              <div>
                <StarDisplay rating={restaurant.avgRating ?? 0} size={15} />
                <p className="text-xs text-muted-foreground mt-0.5">
                  {restaurant.reviewCount === 0
                    ? 'Sin reseñas todavía'
                    : `${restaurant.reviewCount} ${restaurant.reviewCount === 1 ? 'reseña' : 'reseñas'}`}
                </p>
              </div>
            </div>

            <RestaurantBadges restaurant={restaurant} />

            {restaurant.criteriaAverages && (
              <div
                className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5"
                aria-label="Media por ámbito"
              >
                {CRITERIA.map((c) => {
                  const v = restaurant.criteriaAverages?.[c.id]
                  if (v === undefined) return null
                  return (
                    <div key={c.id} className="space-y-0.5">
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span
                          className="text-muted-foreground truncate"
                          title={c.hint}
                        >
                          {c.label}
                          {c.weight > 1 && (
                            <span className="text-primary font-semibold">
                              {' '}
                              ×{c.weight}
                            </span>
                          )}
                        </span>
                        <span className="font-semibold tabular-nums shrink-0">
                          {v.toFixed(1)}
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full rounded-full bg-muted overflow-hidden"
                        role="meter"
                        aria-label={c.label}
                        aria-valuenow={v}
                        aria-valuemin={1}
                        aria-valuemax={10}
                      >
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${(v / 10) * 100}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </SheetHeader>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as 'reviews' | 'write')}
            className="flex-1 flex flex-col gap-0"
          >
            <div className="bg-card border-b px-4 py-2">
              <TabsList className="w-full grid grid-cols-2">
                <TabsTrigger value="reviews">
                  Reseñas ({restaurant.reviewCount})
                </TabsTrigger>
                <TabsTrigger value="write">Escribir reseña</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="reviews" className="p-5 mt-0 space-y-4">
              {restaurant.reviews.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Todavía no hay reseñas. ¡Sé el primero en contar qué tal están
                    sus hamburguesas!
                  </p>
                  <Button size="sm" onClick={() => setActiveTab('write')}>
                    <MessageSquarePlus className="size-4" />
                    Dejar la primera reseña
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      Opiniones de la gente
                    </h3>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveTab('write')}
                    >
                      <MessageSquarePlus className="size-3.5" />
                      Opinar
                    </Button>
                  </div>
                  <ul className="space-y-4">
                    {restaurant.reviews.map((rev) => {
                      const initial = [...rev.author.trim()][0]?.toUpperCase() ?? '?'
                      const createdDate = new Date(rev.createdAt)
                      const dateLabel = Number.isNaN(createdDate.getTime())
                        ? ''
                        : format(createdDate, 'd MMM yyyy', { locale: es })
                      const isOwn = Boolean(
                        currentUser && rev.userId === currentUser.id,
                      )
                      const canManage = Boolean(
                        currentUser && (currentUser.isAdmin || isOwn),
                      )
                      const isEditing = editingReviewId === rev.id
                      const confirmingDelete = confirmDeleteReviewId === rev.id
                      const isDeleting = deletingReviewId === rev.id

                      return (
                        <li key={rev.id} className="flex gap-3">
                          <Avatar className="size-9 shrink-0">
                            <AvatarFallback className="bg-primary/10 text-primary font-semibold text-sm">
                              {initial}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                                <p className="font-semibold text-sm truncate">
                                  {rev.author}
                                </p>
                                <UserBadges
                                  reviewCount={rev.authorReviewCount}
                                  isEsmeralda={rev.authorIsEsmeralda}
                                  compact
                                />
                              </div>
                              <p className="text-xs text-muted-foreground shrink-0 tabular-nums">
                                {rev.overall.toFixed(1)}
                                {dateLabel ? ` · ${dateLabel}` : ''}
                              </p>
                            </div>

                            {isEditing ? (
                              <form
                                onSubmit={(e) => void handleSaveReviewEdit(e, rev.id)}
                                className="mt-2 rounded-lg border border-primary/40 bg-secondary/40 p-3 space-y-2.5"
                              >
                                <div className="space-y-1.5">
                                  {CRITERIA.map((c) => (
                                    <div
                                      key={c.id}
                                      className="rounded border px-2 py-1 bg-background/50 space-y-1"
                                    >
                                      <div className="flex items-center justify-between text-[11px]">
                                        <span className="font-medium">
                                          {c.label}
                                          {c.weight > 1 ? ` (×${c.weight})` : ''}
                                        </span>
                                      </div>
                                      <RatingInput
                                        label={c.label}
                                        value={editRatings[c.id] ?? 0}
                                        onChange={(v) => {
                                          setEditError(null)
                                          setEditRatings((prev) => ({
                                            ...prev,
                                            [c.id]: v,
                                          }))
                                        }}
                                        size={16}
                                      />
                                    </div>
                                  ))}
                                </div>
                                {editPreviewOverall !== null && editAllRated && (
                                  <p className="text-[11px] text-muted-foreground text-center tabular-nums">
                                    Nueva media:{' '}
                                    <strong className="text-foreground">
                                      {editPreviewOverall.toFixed(1)}
                                    </strong>
                                  </p>
                                )}
                                <Textarea
                                  value={editComment}
                                  onChange={(e) => {
                                    setEditError(null)
                                    setEditComment(e.target.value)
                                  }}
                                  rows={3}
                                  maxLength={600}
                                  aria-label="Editar texto de la reseña"
                                />
                                {editError && (
                                  <p className="text-xs text-destructive" role="alert">
                                    {editError}
                                  </p>
                                )}
                                <div className="flex justify-end gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    onClick={cancelEditReview}
                                    disabled={savingEdit}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button
                                    type="submit"
                                    size="sm"
                                    className="h-7 text-xs"
                                    disabled={savingEdit}
                                  >
                                    {savingEdit ? (
                                      <Loader2 className="size-3 animate-spin" />
                                    ) : (
                                      <Save className="size-3" />
                                    )}
                                    Guardar
                                  </Button>
                                </div>
                              </form>
                            ) : (
                              <>
                                <StarDisplay
                                  rating={rev.overall}
                                  size={12}
                                  className="my-1"
                                />
                                {Object.keys(rev.ratings).length > 0 && (
                                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 mb-1">
                                    {CRITERIA.map((c) => {
                                      const v = rev.ratings[c.id]
                                      if (v === undefined) return null
                                      return (
                                        <span
                                          key={c.id}
                                          className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"
                                        >
                                          {c.label}:{' '}
                                          <strong className="text-foreground tabular-nums">
                                            {v}
                                          </strong>
                                        </span>
                                      )
                                    })}
                                  </div>
                                )}
                                <p className="text-sm text-muted-foreground leading-relaxed break-words">
                                  {rev.comment}
                                </p>

                                {canManage && !confirmingDelete && (
                                  <div className="mt-1.5 flex items-center gap-3">
                                    <button
                                      type="button"
                                      onClick={() => startEditReview(rev)}
                                      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary transition-colors"
                                    >
                                      <Pencil className="size-3" />
                                      Editar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteReviewId(rev.id)}
                                      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-destructive transition-colors"
                                    >
                                      <Trash2 className="size-3" />
                                      Borrar
                                    </button>
                                  </div>
                                )}

                                {confirmingDelete && (
                                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-2.5 py-2">
                                    <span className="text-[11px] text-destructive">
                                      ¿Borrar esta reseña definitivamente?
                                    </span>
                                    <div className="flex gap-1.5">
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-6 text-[11px] px-2"
                                        onClick={() => setConfirmDeleteReviewId(null)}
                                        disabled={isDeleting}
                                      >
                                        Cancelar
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="destructive"
                                        className="h-6 text-[11px] px-2"
                                        onClick={() => void handleDeleteReview(rev.id)}
                                        disabled={isDeleting}
                                      >
                                        {isDeleting ? 'Borrando...' : 'Sí, borrar'}
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </>
              )}
            </TabsContent>

            <TabsContent value="write" className="p-5 mt-0">
              {!currentUser ? (
                <div className="rounded-lg border border-primary/40 bg-primary/5 p-5 text-center space-y-3">
                  <p className="text-sm font-semibold">
                    Entra con tu cuenta para valorar
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Así cada reseña que publiques se suma a tu perfil para subir de
                    rango (Bronce, Plata, Oro, Platino y Diamante) y lucir tu
                    insignia junto a tus opiniones.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
                    <Button
                      size="sm"
                      onClick={() => onRequestAuth('register')}
                    >
                      <UserPlus className="size-4" />
                      Crear cuenta
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onRequestAuth('login')}
                    >
                      <LogIn className="size-4" />
                      Ya tengo cuenta
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="flex items-center justify-between gap-2 rounded-md border bg-secondary/40 px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">
                        Publicando como{' '}
                        <strong className="text-foreground">
                          {currentUser.displayName}
                        </strong>
                      </p>
                      <UserBadges
                        reviewCount={currentUser.reviewCount}
                        isEsmeralda={currentUser.isEsmeralda}
                        compact
                        className="mt-1"
                      />
                    </div>
                    <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                      {currentUser.reviewCount}{' '}
                      {currentUser.reviewCount === 1 ? 'reseña' : 'reseñas'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold">Deja tu reseña</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Valora cada ámbito con estrellas de 1 a 10 · la comida y el
                      trato cuentan doble
                    </p>
                  </div>

                  <div
                    className="space-y-2"
                    role="group"
                    aria-label="Valoración por ámbitos"
                  >
                    {CRITERIA.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-md border px-2.5 py-1.5 space-y-1 bg-background/40"
                        title={c.hint}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <Label className="text-xs font-medium leading-tight block truncate">
                              {c.label}
                            </Label>
                            <span className="text-[10px] text-muted-foreground leading-tight block truncate">
                              {c.hint}
                            </span>
                          </div>
                          {c.weight > 1 && (
                            <span className="shrink-0 rounded-full bg-primary/15 text-primary text-[10px] font-semibold px-2 py-0.5">
                              Cuenta ×{c.weight}
                            </span>
                          )}
                        </div>
                        <RatingInput
                          label={c.label}
                          value={ratings[c.id] ?? 0}
                          onChange={(v) => {
                            setFormError(null)
                            setRatings((prev) => ({ ...prev, [c.id]: v }))
                          }}
                          size={19}
                        />
                      </div>
                    ))}
                  </div>

                  {previewOverall !== null && allRated && (
                    <p className="text-xs text-center text-muted-foreground rounded-md bg-secondary/50 py-2 px-3">
                      Nota global de tu reseña (media ponderada):{' '}
                      <span className="font-bold text-foreground tabular-nums">
                        {previewOverall.toFixed(1)}
                      </span>
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="review-comment">Tu opinión</Label>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {comment.length}/600
                      </span>
                    </div>
                    <Textarea
                      id="review-comment"
                      value={comment}
                      onChange={(e) => {
                        setFormError(null)
                        setComment(e.target.value)
                      }}
                      placeholder="¿Cómo estaba la hamburguesa? ¿Y el trato? Cuéntanos..."
                      rows={3}
                      maxLength={600}
                    />
                  </div>

                  {formError && (
                    <p className="text-sm text-destructive" role="alert">
                      {formError}
                    </p>
                  )}

                  <Button type="submit" className="w-full" disabled={submitting}>
                    <Send className="size-4" />
                    {submitting ? 'Publicando...' : 'Publicar reseña'}
                  </Button>
                </form>
              )}
            </TabsContent>
          </Tabs>
        </div>

        <div className="shrink-0 px-5 py-2.5 border-t bg-card">
          <button
            type="button"
            onClick={() => onOpenAdminForRestaurant(restaurant.id)}
            className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-emerald-400 transition-colors"
          >
            <Shield className="size-3" />
            Editar ubicación o borrar local (Admin)
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
