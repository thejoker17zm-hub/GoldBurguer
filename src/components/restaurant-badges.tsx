'use client'

import { Award, Crown } from 'lucide-react'
import type { RestaurantSummary } from '@/lib/types'
import { cn } from '@/lib/utils'

interface RestaurantBadgesProps {
  restaurant: RestaurantSummary
  /** compact: chips pequeños para las tarjetas de la lista lateral. */
  compact?: boolean
}

/**
 * Condecoraciones permanentes de un local por haber ganado «La Burguer del Año»
 * en uno o varios años naturales ya cerrados.
 */
export function RestaurantBadges({
  restaurant,
  compact = false,
}: RestaurantBadgesProps) {
  if (restaurant.awardYears.length === 0) return null

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-1 pt-0.5">
        {restaurant.awardYears.map((year) => (
          <span
            key={year}
            title={`Condecoración permanente: La Burguer del Año ${year}`}
            className="inline-flex items-center gap-1 rounded-full border border-primary/60 bg-primary/15 text-primary px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap"
          >
            <Crown className="shrink-0" size={11} />
            Burguer del Año {year}
          </span>
        ))}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'mt-2 rounded-lg border border-primary/50 bg-gradient-to-r from-primary/15 via-primary/10 to-transparent p-2.5 space-y-1.5',
      )}
      aria-label="Condecoraciones de La Burguer del Año"
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide bm-gold-text">
        <Award className="size-3.5 text-primary shrink-0" />
        Condecoración permanente
      </div>
      <div className="flex flex-wrap gap-1.5">
        {restaurant.awardYears.map((year) => (
          <span
            key={year}
            className="inline-flex items-center gap-1 rounded-full border border-primary/60 bg-primary/20 text-primary px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"
          >
            <Crown className="size-3.5 shrink-0" />
            La Burguer del Año {year}
          </span>
        ))}
      </div>
    </div>
  )
}
