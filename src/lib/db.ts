import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const datasourceUrl =
  process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL

/**
 * Cliente Prisma reutilizado entre peticiones en serverless (Vercel) y en
 * desarrollo local para no agotar el límite de conexiones de PostgreSQL.
 */
export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    ...(datasourceUrl ? { datasourceUrl } : {}),
  })

globalForPrisma.prisma = db
