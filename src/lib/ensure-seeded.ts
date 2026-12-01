import { db } from '@/lib/db'
import { SEED_RESTAURANTS } from '@/lib/seed-data'

let seededThisProcess = false
let seedInFlight: Promise<void> | null = null

/**
 * Si la base de datos en la nube acaba de crearse y todavía no tiene ningún
 * local, siembra automáticamente los 25 reales sin borrar nunca nada.
 */
export async function ensureSeeded(): Promise<void> {
  if (seededThisProcess) return
  if (seedInFlight) return seedInFlight

  seedInFlight = (async () => {
    const existingCount = await db.restaurant.count()
    if (existingCount === 0) {
      await db.restaurant.createMany({
        data: SEED_RESTAURANTS,
        skipDuplicates: true,
      })
    }
    seededThisProcess = true
  })().finally(() => {
    seedInFlight = null
  })

  return seedInFlight
}
