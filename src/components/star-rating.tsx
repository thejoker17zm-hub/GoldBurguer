'use client'

import { Star } from 'lucide-react'
import { useState } from 'react'
import { MAX_RATING } from '@/lib/criteria'
import { cn } from '@/lib/utils'

interface StarDisplayProps {
  rating: number // 0-10, puede ser decimal (media)
  size?: number
  className?: string
}

/** 10 estrellas de solo lectura, soporta medias (relleno parcial por estrella). */
export function StarDisplay({ rating, size = 14, className }: StarDisplayProps) {
  return (
    <span
      className={cn('flex items-center gap-0.5', className)}
      role="img"
      aria-label={`Valoración: ${rating.toFixed(1)} de ${MAX_RATING}`}
    >
      {Array.from({ length: MAX_RATING }, (_, i) => {
        const fill = Math.max(0, Math.min(1, rating - i))
        return (
          <span
            key={i}
            className="relative inline-block shrink-0"
            style={{ width: size, height: size }}
          >
            <Star
              size={size}
              className="absolute inset-0 text-muted-foreground/40"
              strokeWidth={1.5}
            />
            <span
              className="absolute inset-0 overflow-hidden"
              style={{ width: `${fill * 100}%` }}
            >
              <Star
                size={size}
                className="fill-primary text-primary"
                strokeWidth={1.5}
              />
            </span>
          </span>
        )
      })}
    </span>
  )
}

interface RatingInputProps {
  value: number
  onChange: (value: number) => void
  size?: number
  label?: string
}

/** Selector interactivo de 10 estrellas para enviar una reseña. */
export function RatingInput({
  value,
  onChange,
  size = 20,
  label,
}: RatingInputProps) {
  const [hover, setHover] = useState(0)
  const shown = hover || value

  return (
    <div
      className="flex items-center justify-between gap-2"
      role="radiogroup"
      aria-label={label ? `Valoración para ${label}` : 'Valoración de 1 a 10'}
    >
      <div
        className="flex items-center flex-wrap"
        onPointerLeave={() => setHover(0)}
      >
        {Array.from({ length: MAX_RATING }, (_, idx) => idx + 1).map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} de ${MAX_RATING} estrellas`}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') setHover(i)
            }}
            onClick={() => {
              setHover(0)
              onChange(i)
            }}
            className="p-0.5 sm:p-1 transition-transform hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded touch-manipulation"
          >
            <Star
              size={size}
              strokeWidth={1.5}
              className={cn(
                'transition-colors',
                shown >= i
                  ? 'fill-primary text-primary'
                  : 'text-muted-foreground/50',
              )}
            />
          </button>
        ))}
      </div>
      <span className="text-xs font-bold tabular-nums text-muted-foreground shrink-0 w-11 text-right">
        {shown > 0 ? `${shown}/${MAX_RATING}` : '–'}
      </span>
    </div>
  )
}
