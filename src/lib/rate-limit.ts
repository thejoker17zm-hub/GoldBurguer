import type { NextRequest } from 'next/server'

interface RateBucket {
  count: number
  resetAt: number
}

const globalForRateLimit = globalThis as unknown as {
  gbRateLimits: Map<string, RateBucket> | undefined
}

const buckets = globalForRateLimit.gbRateLimits ?? new Map<string, RateBucket>()
globalForRateLimit.gbRateLimits = buckets

function pruneExpired(now: number): void {
  if (buckets.size < 500) return
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = req.headers.get('x-real-ip')?.trim()
  return realIp || 'unknown'
}

export interface RateLimitResult {
  allowed: boolean
  retryAfterSeconds: number
}

/** Comprueba si una clave ya alcanzó su límite sin incrementar el contador. */
export function peekRateLimit(key: string, limit: number): RateLimitResult {
  const now = Date.now()
  pruneExpired(now)

  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    return { allowed: true, retryAfterSeconds: 0 }
  }
  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    }
  }
  return { allowed: true, retryAfterSeconds: 0 }
}

/** Registra un consumo en la ventana fija y devuelve si entra dentro del límite. */
export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now()
  pruneExpired(now)

  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { allowed: true, retryAfterSeconds: 0 }
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    }
  }

  existing.count += 1
  return { allowed: true, retryAfterSeconds: 0 }
}
