import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { getAdminPin, verifyAdminPin } from '@/lib/admin'
import { getCurrentUser } from '@/lib/auth'
import { consumeRateLimit, getClientIp, peekRateLimit } from '@/lib/rate-limit'

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000

/**
 * Comprueba si la petición pertenece a un administrador autenticado (cuenta con
 * `isAdmin = true`) o si aporta el código maestro `ADMIN_PIN` válido.
 * Devuelve una NextResponse de error si no pasa, o null si está autorizada.
 */
export async function verifyAdminRequest(
  req: NextRequest,
  candidatePin?: unknown,
): Promise<NextResponse | null> {
  const currentUser = await getCurrentUser()
  if (currentUser?.isAdmin) {
    return null
  }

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

  const headerPin = req.headers.get('x-admin-pin')
  const rawPin = candidatePin ?? headerPin
  const pin = typeof rawPin === 'string' ? rawPin.trim() : ''
  if (!pin || pin.length > 100) {
    return NextResponse.json(
      { error: 'Necesitas cuenta de administrador o introducir tu código maestro' },
      { status: 401 },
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
