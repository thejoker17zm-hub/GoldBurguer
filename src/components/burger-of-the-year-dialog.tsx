'use client'

import { Crown, Loader2, Medal, RefreshCw, Trophy } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { StarDisplay } from '@/components/star-rating'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { AnnualEntry, AnnualRankingYear } from '@/lib/types'
import { cn } from '@/lib/utils'

interface BurgerOfTheYearDialogProps {
  /** Abre la ficha del local elegido (cerrando antes este diálogo). */
  onOpenRestaurant: (id: string) => void | Promise<void>
}

function EntryButton({
  entry,
  onOpenRestaurant,
  className,
  children,
}: {
  entry: AnnualEntry
  onOpenRestaurant: (id: string) => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={() => onOpenRestaurant(entry.restaurantId)}
      className={cn(
        'text-left transition-colors rounded-lg border border-border hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      aria-label={`Ver ficha de ${entry.name}, nota ${entry.avgRating.toFixed(1)}`}
    >
      {children}
    </button>
  )
}

export function BurgerOfTheYearDialog({
  onOpenRestaurant,
}: BurgerOfTheYearDialogProps) {
  const [open, setOpen] = useState(false)
  const [years, setYears] = useState<AnnualRankingYear[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [selectedYear, setSelectedYear] = useState<number | null>(null)
  const requestIdRef = useRef(0)

  const fetchRanking = useCallback(async () => {
    const reqId = ++requestIdRef.current
    setYears(null)
    setLoadError(false)
    try {
      const res = await fetch('/api/annual-ranking')
      if (!res.ok) throw new Error('fallo de red')
      const data = (await res.json()) as { years: AnnualRankingYear[] }
      if (reqId !== requestIdRef.current) return
      setYears(data.years)
      setSelectedYear(data.years[0]?.year ?? null)
    } catch {
      if (reqId !== requestIdRef.current) return
      setLoadError(true)
    }
  }, [])

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      void fetchRanking()
    } else {
      requestIdRef.current += 1
    }
  }

  const current = years?.find((y) => y.year === selectedYear) ?? null
  const totalYearReviews = current
    ? current.entries.reduce((sum, entry) => sum + entry.reviewCount, 0)
    : 0

  const handleOpenRestaurant = (id: string) => {
    setOpen(false)
    void onOpenRestaurant(id)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-9 border-primary/40 hover:border-primary px-2.5 sm:px-3"
        >
          <Trophy className="size-4 text-primary" />
          <span className="hidden md:inline">La Burguer del Año</span>
          <span className="md:hidden text-xs">Del año</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[85dvh] overflow-y-auto bm-scroll">
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2 bm-gold-text">
            <Trophy className="size-5 text-primary" />
            La Burguer del Año
          </DialogTitle>
          <DialogDescription>
            Cada año natural tiene su propio ranking. Al terminar el año (31 de
            diciembre), la hamburguesería ganadora conserva para siempre su
            condecoración en el perfil.
          </DialogDescription>
        </DialogHeader>

        {years === null && !loadError && (
          <div className="flex items-center justify-center py-10" role="status">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
            <span className="sr-only">Cargando ranking anual</span>
          </div>
        )}

        {loadError && (
          <div className="rounded-lg border border-dashed p-6 text-center">
            <p className="text-sm text-muted-foreground mb-3">
              No se pudo cargar el ranking anual.
            </p>
            <Button variant="outline" size="sm" onClick={() => void fetchRanking()}>
              <RefreshCw className="size-4" />
              Reintentar
            </Button>
          </div>
        )}

        {years !== null && years.length === 0 && (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            Todavía no hay reseñas. Cuando la gente empiece a valorar, aquí
            aparecerá la clasificación de cada año natural.
          </div>
        )}

        {years !== null && years.length > 0 && (
          <div className="space-y-4">
            <Select
              value={selectedYear !== null ? String(selectedYear) : undefined}
              onValueChange={(v) => setSelectedYear(Number(v))}
            >
              <SelectTrigger className="w-full" aria-label="Elegir año del ranking">
                <SelectValue placeholder="Elige un año" />
              </SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={y.year} value={String(y.year)}>
                    {y.year} · {y.isClosed ? 'Ganadora oficial' : 'En curso'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {current && (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs text-muted-foreground">
                    {current.year} · {totalYearReviews}{' '}
                    {totalYearReviews === 1
                      ? 'reseña publicada'
                      : 'reseñas publicadas'}{' '}
                    ese año
                  </p>
                  <span
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                      current.isClosed
                        ? 'border-primary/60 bg-primary/15 text-primary'
                        : 'border-amber-400/40 bg-amber-400/10 text-amber-300',
                    )}
                  >
                    {current.isClosed ? 'Condecoración oficial' : 'Año en curso'}
                  </span>
                </div>

                {!current.isClosed && (
                  <p className="text-[11px] text-muted-foreground rounded-md bg-secondary/50 px-3 py-2">
                    Clasificación provisional de {current.year}. Cuando cierre el
                    año natural, el 1.er puesto recibirá para siempre la
                    condecoración «La Burguer del Año {current.year}» en su ficha.
                  </p>
                )}

                {current.entries[0] && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide bm-gold-text mb-1.5">
                      {current.isClosed ? 'Ganadora oficial' : 'Líder provisional'}
                    </p>
                    <EntryButton
                      entry={current.entries[0]}
                      onOpenRestaurant={handleOpenRestaurant}
                      className="w-full border-primary/60 bg-primary/10 p-3.5"
                    >
                      <div className="flex items-center gap-2">
                        <Crown className="size-5 shrink-0 text-primary" />
                        <span className="text-xs font-semibold uppercase tracking-wide bm-gold-text">
                          {current.isClosed
                            ? `La Burguer del Año ${current.year}`
                            : `1.º puesto provisional · ${current.year}`}
                        </span>
                      </div>
                      <p className="mt-1 font-bold leading-snug truncate">
                        {current.entries[0].name}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <StarDisplay rating={current.entries[0].avgRating} size={13} />
                        <span className="text-sm font-bold tabular-nums">
                          {current.entries[0].avgRating.toFixed(1)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          ({current.entries[0].reviewCount}{' '}
                          {current.entries[0].reviewCount === 1
                            ? 'reseña'
                            : 'reseñas'}{' '}
                          en {current.year})
                        </span>
                      </div>
                    </EntryButton>
                  </div>
                )}

                {(current.entries[1] || current.entries[2]) && (
                  <div className="grid grid-cols-2 gap-2">
                    {[1, 2].map((idx) => {
                      const entry = current.entries[idx]
                      if (!entry) return null
                      const style =
                        idx === 1
                          ? { icon: Trophy, color: 'text-zinc-300', label: '2º puesto' }
                          : { icon: Medal, color: 'text-amber-700', label: '3º puesto' }
                      return (
                        <EntryButton
                          key={entry.restaurantId}
                          entry={entry}
                          onOpenRestaurant={handleOpenRestaurant}
                          className="p-3"
                        >
                          <div className="flex items-center gap-1.5">
                            <style.icon className={cn('size-4 shrink-0', style.color)} />
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                              {style.label}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-semibold leading-snug truncate">
                            {entry.name}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="text-sm font-bold tabular-nums">
                              {entry.avgRating.toFixed(1)}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              ({entry.reviewCount}{' '}
                              {entry.reviewCount === 1 ? 'reseña' : 'reseñas'})
                            </span>
                          </div>
                        </EntryButton>
                      )
                    })}
                  </div>
                )}

                {current.entries.length > 3 && (
                  <ul className="space-y-1.5" aria-label="Resto del ranking anual">
                    {current.entries.slice(3).map((entry, i) => (
                      <li key={entry.restaurantId}>
                        <EntryButton
                          entry={entry}
                          onOpenRestaurant={handleOpenRestaurant}
                          className="w-full flex items-center gap-3 px-3 py-2"
                        >
                          <span className="w-6 shrink-0 text-center text-sm font-bold text-muted-foreground tabular-nums">
                            {i + 4}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold truncate">{entry.name}</p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {entry.address}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-bold tabular-nums">
                              {entry.avgRating.toFixed(1)}
                            </p>
                            <p className="text-[10px] text-muted-foreground tabular-nums">
                              {entry.reviewCount}{' '}
                              {entry.reviewCount === 1 ? 'reseña' : 'reseñas'}
                            </p>
                          </div>
                        </EntryButton>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
