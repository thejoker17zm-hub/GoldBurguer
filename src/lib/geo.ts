export interface LatLng {
  lat: number
  lng: number
}

export const BADAJOZ_CENTER: LatLng = { lat: 38.882, lng: -6.956 }
export const PROVINCIA_CENTER: LatLng = { lat: 38.62, lng: -6.28 }

/** Límites geográficos de la provincia de Badajoz (con margen en los bordes). */
export const BADAJOZ_BOUNDS = {
  minLat: 37.85,
  maxLat: 39.5,
  minLng: -7.55,
  maxLng: -4.65,
} as const

export function isWithinBadajozProvince(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= BADAJOZ_BOUNDS.minLat &&
    lat <= BADAJOZ_BOUNDS.maxLat &&
    lng >= BADAJOZ_BOUNDS.minLng &&
    lng <= BADAJOZ_BOUNDS.maxLng
  )
}

export interface MapZonePreset {
  id: string
  label: string
  lat: number
  lng: number
  zoom: number
}

/** Atajos rápidos para centrar el mapa al añadir un local en cualquier comarca. */
export const BADAJOZ_ZONE_PRESETS: MapZonePreset[] = [
  { id: 'badajoz', label: 'Badajoz', lat: 38.8794, lng: -6.9706, zoom: 14 },
  { id: 'merida', label: 'Mérida', lat: 38.916, lng: -6.344, zoom: 14 },
  { id: 'vegas-altas', label: 'Don Benito / Villanueva', lat: 38.965, lng: -5.83, zoom: 12 },
  { id: 'almendralejo-zafra', label: 'Almendralejo / Zafra', lat: 38.55, lng: -6.41, zoom: 11 },
  { id: 'provincia', label: 'Provincia', lat: 38.62, lng: -6.28, zoom: 9 },
]

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const la1 = (a.lat * Math.PI) / 180
  const la2 = (b.lat * Math.PI) / 180
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function formatDistance(km: number): string {
  const roundedMeters = Math.round((km * 1000) / 10) * 10
  if (roundedMeters < 1000) return `${Math.max(10, roundedMeters)} m`
  return `${(roundedMeters / 1000).toFixed(1)} km`
}
