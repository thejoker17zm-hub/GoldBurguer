'use client'

import {
  Bell,
  Gem,
  LocateFixed,
  Loader2,
  LogIn,
  MapPin,
  MapPinned,
  RefreshCw,
  Search,
  Shield,
  UserRound,
  X,
} from 'lucide-react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AddRestaurantDialog } from '@/components/add-restaurant-dialog'
import { AdminEsmeraldaDialog } from '@/components/admin-esmeralda-dialog'
import type { AdminTab } from '@/components/admin-esmeralda-dialog'
import { AuthAccountDialog } from '@/components/auth-account-dialog'
import type { FocusTarget } from '@/components/burger-map'
import { BurgerOfTheYearDialog } from '@/components/burger-of-the-year-dialog'
import { RestaurantBadges } from '@/components/restaurant-badges'
import { RestaurantDetailSheet } from '@/components/restaurant-detail-sheet'
import { StarDisplay } from '@/components/star-rating'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import {
  BADAJOZ_CENTER,
  PROVINCIA_CENTER,
  formatDistance,
  haversineKm,
} from '@/lib/geo'
import { normalizeText } from '@/lib/text'
import type { RestaurantWithReviews, UserProfile } from '@/lib/types'
import { cn } from '@/lib/utils'

const BurgerMap = dynamic(() => import('@/components/burger-map'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center bg-muted/40">
      <Loader2 className="size-8 animate-spin text-muted-foreground" />
    </div>
  ),
})

type SortMode = 'rating' | 'reviews' | 'distance'
type MapView = 'capital' | 'provincia'

const LEGEND = [
  { label: '9–10 Brutal', color: '#16a34a' },
  { label: '7–8,9 Muy buena', color: '#f59e0b' },
  { label: '5–6,9 Normal', color: '#ea580c' },
  { label: 'Menos de 5', color: '#dc2626' },
  { label: 'Sin opiniones', color: '#78716c' },
]

export default function Home() {
  const { toast } = useToast()
  const [restaurants, setRestaurants] = useState<RestaurantWithReviews[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortMode>('rating')
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [focus, setFocus] = useState<FocusTarget | null>(null)
  const [view, setView] = useState<MapView>('capital')

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null)
  const [pendingCount, setPendingCount] = useState(0)
  const [authDialogOpen, setAuthDialogOpen] = useState(false)
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('register')
  const [adminDialogOpen, setAdminDialogOpen] = useState(false)
  const [adminTab, setAdminTab] = useState<AdminTab>('pending')
  const [adminRestaurantId, setAdminRestaurantId] = useState<string | null>(null)

  const restaurantsRef = useRef<RestaurantWithReviews[]>([])
  const lastNotifiedPendingRef = useRef(0)

  useEffect(() => {
    restaurantsRef.current = restaurants
  }, [restaurants])

  const notifyIfNewPending = useCallback(
    (nextCount: number, isAdmin: boolean) => {
      if (!isAdmin) {
        lastNotifiedPendingRef.current = 0
        return
      }
      if (nextCount > lastNotifiedPendingRef.current) {
        toast({
          title:
            nextCount === 1
              ? '1 local nuevo pendiente de aprobar'
              : `${nextCount} locales pendientes de aprobar`,
          description:
            'Pulsa la campana de avisos arriba para revisarlo, aceptarlo o rechazarlo.',
        })
      }
      lastNotifiedPendingRef.current = nextCount
    },
    [toast],
  )

  const loadCurrentUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me')
      if (!res.ok) return
      const data = (await res.json()) as {
        user: UserProfile | null
        pendingRestaurantsCount?: number
      }
      const nextPending = data.user?.isAdmin
        ? (data.pendingRestaurantsCount ?? 0)
        : 0
      setCurrentUser(data.user)
      setPendingCount(nextPending)
      notifyIfNewPending(nextPending, Boolean(data.user?.isAdmin))
    } catch {
      // Mantiene el estado actual si falla momentáneamente la red.
    }
  }, [notifyIfNewPending])

  const loadRestaurants = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoading(true)
        setLoadError(false)
      }
      try {
        const res = await fetch('/api/restaurants')
        if (!res.ok) throw new Error('fallo de red')
        const data = (await res.json()) as RestaurantWithReviews[]
        setRestaurants(data)
        setLoadError(false)
        return data
      } catch {
        if (!options?.silent) {
          setLoadError(true)
          toast({
            title: 'No se pudieron cargar las hamburgueserías',
            description: 'Comprueba tu conexión e inténtalo de nuevo',
            variant: 'destructive',
          })
        }
        return null
      } finally {
        setLoading(false)
      }
    },
    [toast],
  )

  useEffect(() => {
    let active = true
    fetch('/api/restaurants')
      .then((res) => {
        if (!res.ok) throw new Error('fallo de red')
        return res.json() as Promise<RestaurantWithReviews[]>
      })
      .then((data) => {
        if (!active) return
        setRestaurants(data)
        setLoadError(false)
      })
      .catch(() => {
        if (!active) return
        setLoadError(true)
        toast({
          title: 'No se pudieron cargar las hamburgueserías',
          description: 'Comprueba tu conexión e inténtalo de nuevo',
          variant: 'destructive',
        })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    fetch('/api/auth/me')
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{
              user: UserProfile | null
              pendingRestaurantsCount?: number
            }>)
          : null,
      )
      .then((data) => {
        if (!active || !data) return
        const nextPending = data.user?.isAdmin
          ? (data.pendingRestaurantsCount ?? 0)
          : 0
        setCurrentUser(data.user)
        setPendingCount(nextPending)
        notifyIfNewPending(nextPending, Boolean(data.user?.isAdmin))
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [toast, notifyIfNewPending])

  // Si eres administrador, comprueba nuevas solicitudes al volver a la pestaña y cada 45 s.
  useEffect(() => {
    if (!currentUser?.isAdmin) return
    const check = () => {
      if (document.visibilityState === 'visible') {
        void loadCurrentUser()
      }
    }
    const interval = setInterval(check, 45000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', check)
    }
  }, [currentUser?.isAdmin, loadCurrentUser])

  const filtered = useMemo(() => {
    const q = normalizeText(query)
    const list = restaurants.filter(
      (r) =>
        !q ||
        normalizeText(r.name).includes(q) ||
        normalizeText(r.address).includes(q),
    )

    if (sort === 'distance' && userLocation) {
      return [...list].sort(
        (a, b) => haversineKm(userLocation, a) - haversineKm(userLocation, b),
      )
    }
    if (sort === 'reviews') {
      return [...list].sort(
        (a, b) =>
          b.reviewCount - a.reviewCount ||
          (b.avgRating ?? -1) - (a.avgRating ?? -1) ||
          a.name.localeCompare(b.name, 'es'),
      )
    }
    return [...list].sort(
      (a, b) =>
        (b.avgRating ?? -1) - (a.avgRating ?? -1) ||
        b.reviewCount - a.reviewCount ||
        a.name.localeCompare(b.name, 'es'),
    )
  }, [restaurants, query, sort, userLocation])

  const selected = useMemo(
    () => restaurants.find((r) => r.id === selectedId) ?? null,
    [restaurants, selectedId],
  )

  const handleMapView = (v: MapView) => {
    setView(v)
    const target =
      v === 'capital'
        ? { ...BADAJOZ_CENTER, zoom: 13 }
        : { ...PROVINCIA_CENTER, zoom: 9 }
    setFocus({ ...target, key: Date.now() })
  }

  const handleSelect = useCallback((r: RestaurantWithReviews) => {
    setSelectedId(r.id)
    setSheetOpen(true)
    setFocus({ lat: r.lat, lng: r.lng, zoom: 16, key: Date.now() })
  }, [])

  const handleSelectById = useCallback(
    (id: string) => {
      const r = restaurantsRef.current.find((x) => x.id === id)
      if (r) handleSelect(r)
    },
    [handleSelect],
  )

  const handleOpenFromAnnual = useCallback(
    async (id: string) => {
      const existing = restaurantsRef.current.find((x) => x.id === id)
      if (existing) {
        handleSelect(existing)
        return
      }
      const latest = await loadRestaurants({ silent: true })
      const found = latest?.find((x) => x.id === id)
      if (found) handleSelect(found)
    },
    [handleSelect, loadRestaurants],
  )

  const handleRefreshAllSilent = useCallback(async () => {
    await Promise.all([loadRestaurants({ silent: true }), loadCurrentUser()])
  }, [loadRestaurants, loadCurrentUser])

  const handleRestaurantCreated = useCallback(
    async (created?: RestaurantWithReviews) => {
      const latest = await loadRestaurants({ silent: true })
      if (!created) return
      setQuery('')
      const fresh = latest?.find((r) => r.id === created.id) ?? created
      handleSelect(fresh)
    },
    [handleSelect, loadRestaurants],
  )

  const handleRequestAuth = useCallback((mode: 'login' | 'register') => {
    setAuthInitialMode(mode)
    setAuthDialogOpen(true)
  }, [])

  const handleUserChange = useCallback(
    (user: UserProfile | null, nextPending = 0) => {
      setCurrentUser(user)
      const count = user?.isAdmin ? nextPending : 0
      setPendingCount(count)
      notifyIfNewPending(count, Boolean(user?.isAdmin))
    },
    [notifyIfNewPending],
  )

  const handleOpenAdmin = useCallback(
    (options?: { tab?: AdminTab; restaurantId?: string | null }) => {
      setAdminTab(options?.tab ?? (pendingCount > 0 ? 'pending' : 'restaurants'))
      setAdminRestaurantId(options?.restaurantId ?? null)
      setAdminDialogOpen(true)
    },
    [pendingCount],
  )

  const handleAdminUpdated = useCallback(
    async (deletedRestaurantId?: string) => {
      if (deletedRestaurantId && deletedRestaurantId === selectedId) {
        setSheetOpen(false)
        setSelectedId(null)
      }
      await handleRefreshAllSilent()
    },
    [selectedId, handleRefreshAllSilent],
  )

  const handleLocate = () => {
    if (!('geolocation' in navigator)) {
      toast({
        title: 'Geolocalización no disponible',
        description: 'Tu navegador no permite saber tu ubicación',
        variant: 'destructive',
      })
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setUserLocation(loc)
        setFocus({ ...loc, zoom: 14, key: Date.now() })
        setSort('distance')
        setLocating(false)
        toast({
          title: 'Ubicación encontrada',
          description: 'Lista ordenada por cercanía. Las distancias ya se muestran.',
        })
      },
      () => {
        setLocating(false)
        toast({
          title: 'No pudimos saber tu ubicación',
          description: 'Concede permiso de ubicación e inténtalo otra vez',
          variant: 'destructive',
        })
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-background lg:h-dvh lg:overflow-hidden">
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 px-3 sm:px-4 py-2 sm:py-0">
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:h-14 sm:gap-2.5">
          <div className="flex items-center gap-2 shrink-0">
            <Image
              src="/logo-mark.jpg"
              alt="Logo Gold Burguer"
              width={36}
              height={36}
              priority
              className="size-9 rounded-lg object-cover shadow-sm ring-1 ring-primary/50"
            />
            <div className="leading-tight">
              <h1 className="font-bold text-base tracking-tight bm-gold-text">
                Gold Burguer
              </h1>
              <p className="text-[11px] text-muted-foreground hidden xl:block">
                Las reseñas de las hamburgueserías de Badajoz
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto sm:ml-0 sm:order-3">
            <BurgerOfTheYearDialog onOpenRestaurant={handleOpenFromAnnual} />
            <AddRestaurantDialog
              isAdmin={Boolean(currentUser?.isAdmin)}
              onCreated={handleRestaurantCreated}
            />
            {currentUser?.isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  handleOpenAdmin({
                    tab: pendingCount > 0 ? 'pending' : 'restaurants',
                  })
                }
                className={cn(
                  'relative h-9 px-2.5 gap-1.5',
                  pendingCount > 0
                    ? 'border-amber-400/70 text-amber-300 hover:border-amber-400 hover:bg-amber-400/10'
                    : 'border-emerald-400/50 text-emerald-300 hover:border-emerald-400',
                )}
                aria-label={
                  pendingCount > 0
                    ? `Avisos de administrador: ${pendingCount} locales pendientes`
                    : 'Abrir panel de administrador'
                }
              >
                {pendingCount > 0 ? (
                  <Bell className="size-4 shrink-0" />
                ) : (
                  <Shield className="size-4 shrink-0" />
                )}
                <span className="hidden md:inline text-xs font-semibold">
                  Admin
                </span>
                {pendingCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-amber-500 text-black text-[10px] font-bold px-1 tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </Button>
            )}
            {currentUser ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAuthDialogOpen(true)}
                className={cn(
                  'h-9 px-2.5 gap-1.5 max-w-[140px]',
                  currentUser.isEsmeralda &&
                    'border-emerald-400/60 text-emerald-300 hover:border-emerald-400',
                )}
                aria-label="Ver mi perfil y rangos"
              >
                {currentUser.isEsmeralda ? (
                  <Gem className="size-4 shrink-0 text-emerald-400" />
                ) : (
                  <UserRound className="size-4 shrink-0 text-primary" />
                )}
                <span className="truncate text-xs font-semibold">
                  {currentUser.displayName}
                </span>
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleRequestAuth('login')}
                className="h-9 px-2.5 sm:px-3"
              >
                <LogIn className="size-4" />
                <span className="text-xs sm:text-sm">Entrar</span>
              </Button>
            )}
          </div>

          <div className="relative w-full order-3 sm:order-2 sm:flex-1 sm:max-w-md sm:ml-auto">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre, calle o localidad..."
              className="pl-8 pr-8 h-9 sm:h-10"
              aria-label="Buscar hamburguesería"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row min-h-0">
        <section className="relative isolate z-0 h-[52vh] lg:h-auto lg:flex-1 lg:min-h-0 order-1 lg:order-2 border-b lg:border-b-0">
          <BurgerMap
            restaurants={filtered}
            selectedId={selectedId}
            onSelect={handleSelectById}
            focus={focus}
            userLocation={userLocation}
          />

          <div className="absolute top-3 right-3 z-[1001] flex rounded-lg border bg-card shadow-md overflow-hidden">
            <Button
              variant={view === 'capital' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => handleMapView('capital')}
              className="rounded-none h-9 px-2.5 sm:px-3"
              aria-pressed={view === 'capital'}
            >
              <MapPin className="size-4" />
              Badajoz
            </Button>
            <Button
              variant={view === 'provincia' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => handleMapView('provincia')}
              className="rounded-none h-9 px-2.5 sm:px-3"
              aria-pressed={view === 'provincia'}
            >
              <MapPinned className="size-4" />
              Provincia
            </Button>
          </div>

          <div className="absolute bottom-4 right-4 z-[1001] flex flex-col gap-2 items-end">
            <Button
              size="sm"
              onClick={handleLocate}
              disabled={locating}
              className="shadow-lg"
            >
              {locating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <LocateFixed className="size-4" />
              )}
              {locating ? 'Buscando...' : 'Cerca de mí'}
            </Button>
          </div>

          <div className="absolute bottom-4 left-4 z-[1001] hidden md:block rounded-lg border bg-card/95 backdrop-blur px-3 py-2 shadow-sm">
            <p className="text-[11px] font-semibold text-muted-foreground mb-1">
              Valoración media
            </p>
            <ul className="space-y-0.5">
              {LEGEND.map((l) => (
                <li key={l.label} className="flex items-center gap-2 text-[11px]">
                  <span
                    className="size-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: l.color }}
                  />
                  {l.label}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <aside className="w-full lg:w-[380px] shrink-0 lg:border-r order-2 lg:order-1 flex flex-col lg:h-full">
          <div className="flex items-center gap-2 p-3 border-b">
            <Select value={sort} onValueChange={(v) => setSort(v as SortMode)}>
              <SelectTrigger className="w-[190px] h-9" aria-label="Ordenar lista">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="rating">Mejor valoradas</SelectItem>
                <SelectItem value="reviews">Más reseñas</SelectItem>
                <SelectItem value="distance" disabled={!userLocation}>
                  Más cercanas
                </SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground ml-auto shrink-0 tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'sitio' : 'sitios'}
            </span>
          </div>

          {!userLocation && (
            <p className="px-3 py-2 text-[11px] text-muted-foreground border-b bg-secondary/50">
              Pulsa «Cerca de mí» en el mapa para ver las distancias y ordenar por cercanía.
            </p>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto bm-scroll p-3 space-y-2">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-lg" />
              ))
            ) : loadError ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="text-sm text-muted-foreground mb-3">
                  No se pudieron cargar las hamburgueserías.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void loadRestaurants()}
                >
                  <RefreshCw className="size-4" />
                  Reintentar
                </Button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground space-y-2">
                <p>No hay hamburgueserías que coincidan con «{query}».</p>
                {query && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setQuery('')}
                  >
                    Ver todas
                  </Button>
                )}
              </div>
            ) : (
              filtered.map((r) => {
                const dist = userLocation ? haversineKm(userLocation, r) : null
                return (
                  <Card
                    key={r.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelect(r)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleSelect(r)
                      }
                    }}
                    className={cn(
                      'cursor-pointer transition-all hover:shadow-md hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring py-0',
                      selectedId === r.id && 'border-primary ring-1 ring-primary',
                    )}
                  >
                    <CardContent className="p-3.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-semibold text-sm leading-snug">
                          {r.name}
                        </h2>
                        {dist !== null && (
                          <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                            {formatDistance(dist)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StarDisplay rating={r.avgRating ?? 0} size={13} />
                        <span className="text-xs font-bold tabular-nums">
                          {r.avgRating !== null ? r.avgRating.toFixed(1) : '–'}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          ({r.reviewCount} {r.reviewCount === 1 ? 'reseña' : 'reseñas'})
                        </span>
                      </div>
                      <RestaurantBadges restaurant={r} compact />
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <MapPin className="size-3 shrink-0" />
                        <span className="truncate">{r.address}</span>
                      </p>
                    </CardContent>
                  </Card>
                )
              })
            )}
          </div>
        </aside>
      </main>

      <footer className="mt-auto border-t py-2.5 px-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-muted-foreground">
        <span>
          <span className="inline-flex items-center gap-1.5 align-middle">
            <Image
              src="/logo-mark.jpg"
              alt=""
              width={18}
              height={18}
              className="size-[18px] rounded-full object-cover ring-1 ring-primary/40"
            />
            <span className="bm-gold-text font-semibold">Gold Burguer</span>
          </span>{' '}
          · Mapa colaborativo de hamburgueserías de Badajoz y su provincia
        </span>
        <button
          type="button"
          onClick={() =>
            handleOpenAdmin({
              tab: pendingCount > 0 ? 'pending' : 'restaurants',
            })
          }
          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground/80 hover:text-emerald-400 transition-colors"
        >
          <Shield className="size-3" />
          Panel Admin
          {pendingCount > 0 && (
            <span className="rounded-full bg-amber-500 text-black font-bold px-1.5 text-[10px] leading-4 tabular-nums">
              {pendingCount}
            </span>
          )}
        </button>
      </footer>

      <RestaurantDetailSheet
        key={selected?.id ?? 'none'}
        restaurant={selected}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        currentUser={currentUser}
        onRequestAuth={handleRequestAuth}
        onOpenAdminForRestaurant={(restaurantId) => {
          setSheetOpen(false)
          handleOpenAdmin({ tab: 'restaurants', restaurantId })
        }}
        onReviewAdded={handleRefreshAllSilent}
      />

      <AuthAccountDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        mode={authInitialMode}
        onModeChange={setAuthInitialMode}
        user={currentUser}
        onUserChange={handleUserChange}
        onOpenAdmin={() =>
          handleOpenAdmin({ tab: pendingCount > 0 ? 'pending' : 'users' })
        }
      />

      <AdminEsmeraldaDialog
        open={adminDialogOpen}
        onOpenChange={setAdminDialogOpen}
        currentUser={currentUser}
        restaurants={restaurants}
        activeTab={adminTab}
        onActiveTabChange={setAdminTab}
        initialRestaurantId={adminRestaurantId}
        onUpdated={handleAdminUpdated}
      />
    </div>
  )
}
