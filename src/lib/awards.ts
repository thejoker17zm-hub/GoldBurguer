import type { AnnualRankingYear } from '@/lib/types'

/**
 * ──────────────────────────────────────────────────────────────────────────
 *  «LA BURGUER DEL AÑO»: ranking anual y condecoraciones permanentes
 * ──────────────────────────────────────────────────────────────────────────
 *  - Cada reseña cuenta para la media global del local y para la clasificación
 *    del año natural en que se publicó (zona horaria Europe/Madrid).
 *  - Mientras el año está en curso (`isClosed = false`), la clasificación
 *    muestra al líder provisional.
 *  - Al cerrarse cada año natural (a partir del 1 de enero del año siguiente,
 *    `isClosed = true`), el local con mejor media (desempate: más reseñas)
 *    recibe PARA SIEMPRE la condecoración «La Burguer del Año <año>» en su
 *    ficha y tarjeta.
 */
interface RestaurantForAwards {
  id: string
  name: string
  address: string
  reviews: { overall: number; createdAt: Date }[]
}

interface YearAccumulator {
  name: string
  address: string
  sum: number
  count: number
}

const yearFormatter = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
})

/** Año natural en España (Europe/Madrid) para una fecha dada. */
export function getMadridYear(date: Date = new Date()): number {
  return Number(yearFormatter.format(date))
}

export function computeAnnualRankings(
  restaurants: RestaurantForAwards[],
  now: Date = new Date(),
): AnnualRankingYear[] {
  const currentYear = getMadridYear(now)
  const byYear = new Map<number, Map<string, YearAccumulator>>()

  for (const restaurant of restaurants) {
    for (const review of restaurant.reviews) {
      const year = getMadridYear(review.createdAt)
      let byRestaurant = byYear.get(year)
      if (!byRestaurant) {
        byRestaurant = new Map()
        byYear.set(year, byRestaurant)
      }
      let acc = byRestaurant.get(restaurant.id)
      if (!acc) {
        acc = {
          name: restaurant.name,
          address: restaurant.address,
          sum: 0,
          count: 0,
        }
        byRestaurant.set(restaurant.id, acc)
      }
      acc.sum += review.overall
      acc.count += 1
    }
  }

  return Array.from(byYear.entries())
    .map(([year, byRestaurant]) => {
      const ranked = Array.from(byRestaurant.entries())
        .map(([restaurantId, acc]) => {
          const exactAvg = Math.round((acc.sum / acc.count) * 10000) / 10000
          return {
            restaurantId,
            name: acc.name,
            address: acc.address,
            exactAvg,
            avgRating: Math.round((acc.sum / acc.count) * 10) / 10,
            reviewCount: acc.count,
          }
        })
        .sort(
          (a, b) =>
            b.exactAvg - a.exactAvg ||
            b.reviewCount - a.reviewCount ||
            a.name.localeCompare(b.name, 'es'),
        )
        .map(({ exactAvg: _exactAvg, ...entry }) => entry)

      return {
        year,
        isClosed: year < currentYear,
        entries: ranked,
      }
    })
    .sort((a, b) => b.year - a.year)
}

/**
 * Condecoraciones permanentes por local: solo incluye los años naturales
 * ya cerrados en los que ese local quedó 1º.
 */
export function computeAwardsByRestaurant(
  restaurants: RestaurantForAwards[],
  now: Date = new Date(),
): Map<string, number[]> {
  const rankings = computeAnnualRankings(restaurants, now)
  const winners = new Map<string, number[]>()

  for (const { year, isClosed, entries } of rankings) {
    if (!isClosed) continue
    const winner = entries[0]
    if (!winner) continue
    const years = winners.get(winner.restaurantId) ?? []
    years.push(year)
    winners.set(winner.restaurantId, years)
  }

  return winners
}
