import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  createSessionCookie,
  hashPassword,
  normalizeUsername,
} from '@/lib/auth'
import { db } from '@/lib/db'
import { consumeRateLimit, getClientIp, peekRateLimit } from '@/lib/rate-limit'
import { cleanWhitespace } from '@/lib/text'
import type { UserProfile } from '@/lib/types'

const REGISTER_LIMIT = 5
const REGISTER_WINDOW_MS = 60 * 60 * 1000

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'El usuario debe tener al menos 3 caracteres')
    .max(24, 'El usuario no puede superar los 24 caracteres')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'El usuario solo puede llevar letras, números, puntos, guiones o guion bajo (sin espacios)',
    ),
  displayName: z
    .string()
    .transform(cleanWhitespace)
    .pipe(
      z
        .string()
        .min(2, 'Tu nombre visible debe tener al menos 2 letras')
        .max(32, 'Tu nombre visible no puede superar los 32 caracteres'),
    ),
  password: z
    .string()
    .min(6, 'La contraseña debe tener al menos 6 caracteres')
    .max(72, 'La contraseña es demasiado larga'),
})

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req)
    const rateKey = `auth-register:${ip}`
    const preCheck = peekRateLimit(rateKey, REGISTER_LIMIT)
    if (!preCheck.allowed) {
      return NextResponse.json(
        { error: 'Has creado varias cuentas seguidas. Espera un poco antes de intentarlo de nuevo.' },
        {
          status: 429,
          headers: { 'Retry-After': String(preCheck.retryAfterSeconds) },
        },
      )
    }

    const body = await req.json().catch(() => null)
    const parsed = registerSchema.safeParse(body)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    const username = normalizeUsername(parsed.data.username)
    const existing = await db.user.findUnique({ where: { username } })
    if (existing) {
      return NextResponse.json(
        { error: 'Ese nombre de usuario ya está ocupado. Prueba con otro.' },
        { status: 409 },
      )
    }

    const limit = consumeRateLimit(rateKey, REGISTER_LIMIT, REGISTER_WINDOW_MS)
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Has creado varias cuentas seguidas. Espera un poco antes de intentarlo de nuevo.' },
        {
          status: 429,
          headers: { 'Retry-After': String(limit.retryAfterSeconds) },
        },
      )
    }

    const user = await db.user.create({
      data: {
        username,
        displayName: parsed.data.displayName,
        passwordHash: hashPassword(parsed.data.password),
      },
    })

    await createSessionCookie(user.id)

    const profile: UserProfile = {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      isEsmeralda: user.isEsmeralda,
      isAdmin: user.isAdmin,
      reviewCount: 0,
    }

    return NextResponse.json({ user: profile, pendingRestaurantsCount: 0 }, { status: 201 })
  } catch (error) {
    console.error('POST /api/auth/register error:', error)
    return NextResponse.json(
      { error: 'No se pudo crear la cuenta' },
      { status: 500 },
    )
  }
}
