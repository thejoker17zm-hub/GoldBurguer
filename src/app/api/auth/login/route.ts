import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  createSessionCookie,
  normalizeUsername,
  verifyPassword,
} from '@/lib/auth'
import { db } from '@/lib/db'
import { consumeRateLimit, getClientIp, peekRateLimit } from '@/lib/rate-limit'
import type { UserProfile } from '@/lib/types'

const MAX_FAILED_LOGINS = 8
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Introduce tu usuario').max(64),
  password: z.string().min(1, 'Introduce tu contraseña').max(72),
})

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req)
    const rateKey = `auth-login-fail:${ip}`
    const preCheck = peekRateLimit(rateKey, MAX_FAILED_LOGINS)
    if (!preCheck.allowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos fallidos. Espera unos minutos antes de volver a probar.' },
        {
          status: 429,
          headers: { 'Retry-After': String(preCheck.retryAfterSeconds) },
        },
      )
    }

    const body = await req.json().catch(() => null)
    const parsed = loginSchema.safeParse(body)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    const username = normalizeUsername(parsed.data.username)
    const user = await db.user.findUnique({
      where: { username },
      include: { _count: { select: { reviews: true } } },
    })

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      const fail = consumeRateLimit(rateKey, MAX_FAILED_LOGINS, LOCKOUT_WINDOW_MS)
      if (!fail.allowed) {
        return NextResponse.json(
          { error: 'Demasiados intentos fallidos. Espera unos minutos antes de volver a probar.' },
          {
            status: 429,
            headers: { 'Retry-After': String(fail.retryAfterSeconds) },
          },
        )
      }
      return NextResponse.json(
        { error: 'Usuario o contraseña incorrectos' },
        { status: 401 },
      )
    }

    await createSessionCookie(user.id)

    const profile: UserProfile = {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      isEsmeralda: user.isEsmeralda,
      isAdmin: user.isAdmin,
      reviewCount: user._count.reviews,
    }

    const pendingRestaurantsCount = user.isAdmin
      ? await db.restaurant.count({ where: { status: 'PENDING' } })
      : 0

    return NextResponse.json({ user: profile, pendingRestaurantsCount })
  } catch (error) {
    console.error('POST /api/auth/login error:', error)
    return NextResponse.json(
      { error: 'No se pudo iniciar sesión' },
      { status: 500 },
    )
  }
}
