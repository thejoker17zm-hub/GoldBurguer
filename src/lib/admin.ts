import { createHash, timingSafeEqual } from 'node:crypto'

const DEV_FALLBACK_PIN = 'corona'
const PLACEHOLDER_PIN = 'cambia-esta-clave-secreta'

/**
 * Devuelve el código de propietario configurado en ADMIN_PIN.
 * En producción (Vercel) NO acepta valores por defecto ni cadenas vacías.
 */
export function getAdminPin(): string | null {
  const configured = process.env.ADMIN_PIN?.trim()
  if (configured && configured !== PLACEHOLDER_PIN) {
    return configured
  }
  if (process.env.NODE_ENV !== 'production') {
    return DEV_FALLBACK_PIN
  }
  return null
}

function sha256(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest()
}

/** Compara el PIN recibido en tiempo constante para evitar fugas por temporización. */
export function verifyAdminPin(candidate: string): boolean {
  const configured = getAdminPin()
  if (!configured) return false
  return timingSafeEqual(sha256(candidate.trim()), sha256(configured))
}
