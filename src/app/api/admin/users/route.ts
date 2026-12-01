import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAdminPin, verifyAdminPin } from '@/lib/admin'
import { db } from '@/lib/db'
import { consumeRateLimit, getClientIp, peekRateLimit } from '@/lib/rate-limit'
import type { AdminUserItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000

const bodySchema = z.object({
  pin: z.string().trim().min(1, 'Introduce tu código de administrador').max(100),
})

/** Lista los usuarios registrados para que el administrador asigne o quite Esmeralda. */
export async function POST(req: NextRequest) {
  try {
    if (!getAdminPin()) {
      return NextResponse.json(
        {
          error:
            'El código de administrador no está configurado en el servidor (ADMIN_PIN)',
        },
        { status: 503 },
      )
    }

    const ip = getClientIp(req)
    const rateKey = `admin-pin-fail:${ip}`
    const preCheck = peekRateLimit(rateKey, MAX_FAILED_ATTEMPTS)
    if (!preCheck.allowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos fallidos. Espera unos minutos.' },
        {
          status: 429,
          headers: { 'Retry-After': String(preCheck.retryAfterSeconds) },
        },
      )
    }

    const body = await req.json().catch(() => null)
    const parsed = bodySchema.safeParse(body)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    if (!verifyAdminPin(parsed.data.pin)) {
      const fail = consumeRateLimit(rateKey, MAX_FAILED_ATTEMPTS, LOCKOUT_WINDOW_MS)
      if (!fail.allowed) {
        return NextResponse.json(
          { error: 'Demasiados intentos fallidos. Espera unos minutos.' },
          {
            status: 429,
            headers: { 'Retry-After': String(fail.retryAfterSeconds) },
          },
        )
      }
      return NextResponse.json({ error: 'Código incorrecto' }, { status: 403 })
    }

    const users = await db.user.findMany({
      select: {
        id: true,
        username: true,
        displayName: true,
        isEsmeralda: true,
        createdAt: true,
        _count: { select: { reviews: true } },
      },
      orderBy: [{ isEsmeralda: 'desc' }, { createdAt: 'desc' }],
    })

    const mapped: AdminUserItem[] = users.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      isEsmeralda: u.isEsmeralda,
      reviewCount: u._count.reviews,
      createdAt: u.createdAt.toISOString(),
    }))

    return NextResponse.json({ users: mapped })
  } catch (error) {
    console.error('POST /api/admin/users error:', error)
    return NextResponse.json(
      { error: 'No se pudieron cargar los usuarios' },
      { status: 500 },
    )
  }
}
