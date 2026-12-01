/** Resuelve la URL pública de la web en Vercel o en local. */
function normalizeUrl(raw: string, defaultProtocol = 'https://'): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!trimmed) return null
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `${defaultProtocol}${trimmed}`
  try {
    return new URL(withProto).toString().replace(/\/+$/, '')
  } catch {
    return null
  }
}

export function getSiteUrl(): string {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ]
  for (const candidate of candidates) {
    if (!candidate) continue
    const normalized = normalizeUrl(candidate)
    if (normalized) return normalized
  }
  return 'http://localhost:3000'
}
