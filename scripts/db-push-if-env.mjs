/**
 * Si hay una base de datos PostgreSQL configurada en el entorno (p. ej. Vercel
 * con Neon), sincroniza las tablas antes de compilar Next.js para que no haga
 * falta ejecutar comandos manuales tras desplegar.
 *
 * Para `prisma db push` usa la URL directa (sin PgBouncer) cuando existe
 * DATABASE_URL_UNPOOLED o POSTGRES_URL_NON_POOLING.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'

const pooledUrl =
  process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || ''

const directUrl =
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.POSTGRES_URL_NON_POOLING ||
  pooledUrl.replace('-pooler.', '.')

if (
  !directUrl ||
  directUrl.includes('USUARIO:CLAVE@HOST') ||
  (!directUrl.startsWith('postgres://') &&
    !directUrl.startsWith('postgresql://'))
) {
  console.log('[build] Sin DATABASE_URL de PostgreSQL; se omite prisma db push.')
  process.exit(0)
}

const env = { ...process.env, DATABASE_URL: directUrl }
const require = createRequire(import.meta.url)

let prismaCliPath = null
try {
  prismaCliPath = require.resolve('prisma/build/index.js')
} catch {
  prismaCliPath = null
}

console.log('[build] Sincronizando esquema Prisma con PostgreSQL...')
const res = prismaCliPath
  ? spawnSync(process.execPath, [prismaCliPath, 'db', 'push', '--skip-generate'], {
      stdio: 'inherit',
      env,
    })
  : spawnSync('npx', ['prisma', 'db', 'push', '--skip-generate'], {
      stdio: 'inherit',
      env,
      shell: process.platform === 'win32',
    })

process.exit(res.status ?? 1)
