'use client'

import { ESMERALDA_RANK, rankForCount } from '@/lib/ranks'
import { cn } from '@/lib/utils'

interface UserBadgesProps {
  reviewCount: number
  isEsmeralda: boolean
  compact?: boolean
  className?: string
}

const CHIP_BASE =
  'inline-flex items-center gap-1 rounded-full border font-semibold whitespace-nowrap'

/**
 * Insignias de una persona (usuario):
 *  - Rango especial de prestigio «Esmeralda» (asignado por el administrador).
 *  - Rango por número de reseñas (10 Bronce, 20 Plata, 30 Oro, 40 Platino, 50 Diamante).
 */
export function UserBadges({
  reviewCount,
  isEsmeralda,
  compact = false,
  className,
}: UserBadgesProps) {
  const rank = rankForCount(reviewCount)
  if (!isEsmeralda && !rank) return null

  const chipSize = compact
    ? 'px-1.5 py-0.5 text-[10px] leading-none'
    : 'px-2.5 py-0.5 text-xs'
  const iconSize = compact ? 10 : 13

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1', className)}>
      {isEsmeralda && (
        <span
          title="Rango especial Esmeralda · asignado por el administrador"
          className={cn(CHIP_BASE, ESMERALDA_RANK.chip, chipSize)}
        >
          <ESMERALDA_RANK.icon className="shrink-0" size={iconSize} />
          {ESMERALDA_RANK.label}
        </span>
      )}

      {rank && (
        <span
          title={`Rango ${rank.label} (${reviewCount} ${reviewCount === 1 ? 'reseña' : 'reseñas'})`}
          className={cn(CHIP_BASE, rank.chip, chipSize)}
        >
          <rank.icon className="shrink-0" size={iconSize} />
          {rank.label}
        </span>
      )}
    </span>
  )
}
