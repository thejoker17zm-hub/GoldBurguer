import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { getAdminPin, verifyAdminPin } from '@/lib/admin'
import { consumeRateLimit, getClientIp, peekRateLimit } from '@/lib/rate-limit'

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000

/**
 * Valida la clave de administrador (ADMIN_PIN) con bloqueo solo tras intentos
 * fallidos. Devuelve una NextResponse de error si no pasa, o null si es válida.
 */
export function verifyAdminRequest(
  req: NextRequest,
  candidatePin: unknown,
): NextResponse | null {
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

  const pin = typeof candidatePin === 'string' ? candidatePin.trim() : ''
  if (!pin || pin.length > 100) {
    return NextResponse.json(
      { error: 'Introduce tu código de administrador' },
      { status: 400 },
    )
  }

  if (!verifyAdminPin(pin)) {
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

  return null
}
