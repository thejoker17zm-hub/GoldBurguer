/**
 * ──────────────────────────────────────────────────────────────────────────
 *  CRITERIOS DE VALORACIÓN DE GOLD BURGUER
 * ──────────────────────────────────────────────────────────────────────────
 *  Cada reseña puntúa de 1 a 10 estrellas CADA uno de estos ámbitos.
 *
 *  La nota global NO es una media simple: es PONDERADA con el campo weight.
 *  Ahora mismo: calidad de la comida y calidad del trato cuentan ×2;
 *  limpieza, velocidad, precio-calidad y acompañantes cuentan ×1.
 *
 *  Nota global = Σ(valoración × peso) / Σ(pesos de los ámbitos valorados)
 */
export interface Criterion {
  id: string
  label: string
  hint: string
  /** Peso de este ámbito en la nota global (comida y trato = 2, resto = 1). */
  weight: number
}

/** Escala de estrellas: de 1 a 10. */
export const MAX_RATING = 10

export const CRITERIA: Criterion[] = [
  {
    id: 'comida',
    label: 'Calidad de la comida',
    hint: 'Sabor, punto de la carne, ingredientes',
    weight: 2,
  },
  {
    id: 'trato',
    label: 'Calidad del trato',
    hint: 'Cómo te tratan: amabilidad y servicio',
    weight: 2,
  },
  {
    id: 'limpieza',
    label: 'Limpieza del local',
    hint: 'Mesas, suelo, baños y cocina',
    weight: 1,
  },
  {
    id: 'velocidad',
    label: 'Velocidad',
    hint: 'Cuánto tardan en tomar nota y servir',
    weight: 1,
  },
  {
    id: 'precio',
    label: 'Precio calidad',
    hint: 'Lo que pagas por lo que comes',
    weight: 1,
  },
  {
    id: 'acompanantes',
    label: 'Acompañantes',
    hint: 'Otros platos aparte de la hamburguesa',
    weight: 1,
  },
]

export const CRITERIA_IDS: string[] = CRITERIA.map((c) => c.id)

/** Mapa de valoraciones { criterioId: 1..10 } */
export type RatingsMap = Record<string, number>

/**
 * Nota global PONDERADA de una reseña (1-10), redondeada a 2 decimales.
 * Comida y trato pesan el doble que el resto. Si un ámbito no está
 * valorado, su peso no cuenta en el denominador.
 */
export function overallFromRatings(ratings: RatingsMap): number | null {
  let weightedSum = 0
  let weightTotal = 0
  for (const c of CRITERIA) {
    const v = ratings[c.id]
    if (typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= MAX_RATING) {
      weightedSum += v * c.weight
      weightTotal += c.weight
    }
  }
  if (weightTotal === 0) return null
  return Math.round((weightedSum / weightTotal) * 100) / 100
}

/** Media por criterio a partir de varias reseñas, redondeada a 1 decimal. */
export function averageByCriterion(
  reviews: { ratings: string }[],
): RatingsMap | null {
  const totals: Record<string, { sum: number; count: number }> = {}
  for (const rev of reviews) {
    const parsed = parseRatings(rev.ratings)
    for (const [key, value] of Object.entries(parsed)) {
      totals[key] ??= { sum: 0, count: 0 }
      totals[key].sum += value
      totals[key].count += 1
    }
  }
  if (Object.keys(totals).length === 0) return null
  const averages: RatingsMap = {}
  for (const [key, { sum, count }] of Object.entries(totals)) {
    averages[key] = Math.round((sum / count) * 10) / 10
  }
  return averages
}

/** Parsea el JSON de ratings guardado en la BD a un objeto seguro. */
export function parseRatings(json: string): RatingsMap {
  try {
    const parsed = JSON.parse(json) as unknown
    if (typeof parsed !== 'object' || parsed === null) return {}
    const clean: RatingsMap = {}
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        CRITERIA_IDS.includes(key) &&
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= 1 &&
        value <= MAX_RATING
      ) {
        clean[key] = value
      }
    }
    return clean
  } catch {
    return {}
  }
}
