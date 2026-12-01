import { PrismaClient } from '@prisma/client'
import { SEED_RESTAURANTS } from '../src/lib/seed-data'

const datasourceUrl =
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL

const db = new PrismaClient(datasourceUrl ? { datasourceUrl } : undefined)

async function main() {
  const shouldReset = process.argv.includes('--reset')

  if (shouldReset) {
    console.log('Modo --reset: borrando reseñas y locales existentes...')
    await db.review.deleteMany()
    await db.restaurant.deleteMany()
  }

  console.log('Sembrando hamburgueserías reales de Badajoz y su provincia...')
  const result = await db.restaurant.createMany({
    data: SEED_RESTAURANTS,
    skipDuplicates: true,
  })

  const total = await db.restaurant.count()
  console.log(
    `Listo: ${result.count} locales añadidos (total en base de datos: ${total}).`,
  )
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
