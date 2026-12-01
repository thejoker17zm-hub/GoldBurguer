import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { db } from '@/lib/db'
import type { UserProfile } from '@/lib/types'

export const SESSION_COOKIE_NAME = 'gb_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 días

function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':')
  if (parts.length !== 2) return false
  const [salt, expectedHex] = parts
  if (!salt || !expectedHex) return false

  try {
    const expected = Buffer.from(expectedHex, 'hex')
    const actual = scryptSync(password, salt, 64)
    if (expected.length !== actual.length) return false
    return timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

/** Normaliza un nombre de usuario para login (minúsculas, sin espacios). */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase()
}

export async function createSessionCookie(userId: string): Promise<void> {
  const token = randomBytes(32).toString('hex')
  const tokenHash = hashToken(token)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)

  await db.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
    },
  })

  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (token) {
    await db.session
      .deleteMany({ where: { tokenHash: hashToken(token) } })
      .catch(() => {})
  }
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
}

/** Devuelve el usuario autenticado actual junto a su total de reseñas, o null. */
export async function getCurrentUser(): Promise<UserProfile | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (!token) return null

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          isEsmeralda: true,
          isAdmin: true,
          _count: { select: { reviews: true } },
        },
      },
    },
  })

  if (!session) return null
  if (session.expiresAt.getTime() <= Date.now()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {})
    return null
  }

  return {
    id: session.user.id,
    username: session.user.username,
    displayName: session.user.displayName,
    isEsmeralda: session.user.isEsmeralda,
    isAdmin: session.user.isAdmin,
    reviewCount: session.user._count.reviews,
  }
}
