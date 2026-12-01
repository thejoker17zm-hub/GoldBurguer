/**
 * ──────────────────────────────────────────────────────────────────────────
 *  RANGOS DE LOS USUARIOS SEGÚN SUS RESEÑAS PUBLICADAS
 * ──────────────────────────────────────────────────────────────────────────
 *  Cada persona sube de rango según el NÚMERO TOTAL de reseñas que lleva:
 *
 *    10 reseñas  →  Bronce
 *    20 reseñas  →  Plata
 *    30 reseñas  →  Oro
 *    40 reseñas  →  Platino
 *    50 reseñas  →  Diamante
 *
 *  Si en el futuro quieres hacerlo más exigente, cambia únicamente los
 *  números `min` en esta lista: perfiles, barras de progreso e insignias
 *  junto a cada reseña se actualizarán automáticamente.
 *
 *  Además existe el rango especial de prestigio «Esmeralda», que SOLO puede
 *  asignar o quitar el administrador (src/lib/admin.ts) a sí mismo y a las
 *  personas que elija.
 */
import { Gem, Medal } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface UserRank {
  id: string
  label: string
  /** Número de reseñas necesarias para alcanzar este rango. */
  min: number
  icon: LucideIcon
  /** Clases Tailwind del chip (borde, fondo y color). */
  chip: string
}

export const USER_RANKS: UserRank[] = [
  {
    id: 'bronce',
    label: 'Bronce',
    min: 10,
    icon: Medal,
    chip: 'border-amber-700/50 bg-amber-700/10 text-amber-500',
  },
  {
    id: 'plata',
    label: 'Plata',
    min: 20,
    icon: Medal,
    chip: 'border-zinc-300/50 bg-zinc-300/10 text-zinc-300',
  },
  {
    id: 'oro',
    label: 'Oro',
    min: 30,
    icon: Medal,
    chip: 'border-primary/50 bg-primary/10 text-primary',
  },
  {
    id: 'platino',
    label: 'Platino',
    min: 40,
    icon: Medal,
    chip: 'border-cyan-100/60 bg-cyan-100/10 text-cyan-100',
  },
  {
    id: 'diamante',
    label: 'Diamante',
    min: 50,
    icon: Gem,
    chip: 'border-sky-400/50 bg-sky-400/10 text-sky-300',
  },
]

export const ESMERALDA_RANK = {
  id: 'esmeralda',
  label: 'Esmeralda',
  icon: Gem,
  chip: 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300',
} as const

/** Rango ganado por un usuario con `count` reseñas publicadas. */
export function rankForCount(count: number): UserRank | null {
  let current: UserRank | null = null
  for (const rank of USER_RANKS) {
    if (count >= rank.min) current = rank
  }
  return current
}

/** Siguiente rango al que aspira un usuario con `count` reseñas. */
export function nextRank(count: number): UserRank | null {
  return USER_RANKS.find((rank) => count < rank.min) ?? null
}
