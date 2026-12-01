import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAdminPin, verifyAdminPin } from '@/lib/admin'
import { db } from '@/lib/db'
import { consumeRateLimit, getClientIp, peekRateLimit } from '@/lib/rate-limit'

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000

const bodySchema = z.object({
  pin: z.string().trim().min(1, 'Introduce tu código de administrador').max(100),
  isEsmeralda: z.boolean(),
})

/** Activa o quita el rango especial «Esmeralda» a un usuario concreto. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

    const { id } = await params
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

    const existing = await db.user.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { error: 'Usuario no encontrado' },
        { status: 404 },
      )
    }

    const updated = await db.user.update({
      where: { id },
      data: { isEsmeralda: parsed.data.isEsmeralda },
      select: { id: true, isEsmeralda: true },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('PATCH /api/admin/users/[id]/esmeralda error:', error)
    return NextResponse.json(
      { error: 'No se pudo actualizar el rango Esmeralda' },
      { status: 500 },
    )
  }
}
