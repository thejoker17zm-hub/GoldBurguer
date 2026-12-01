'use client'

import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect } from 'react'
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { BADAJOZ_CENTER } from '@/lib/geo'
import type { RestaurantSummary } from '@/lib/types'

export interface FocusTarget {
  lat: number
  lng: number
  zoom?: number
  key: number
}

export interface BurgerMapProps {
  restaurants: RestaurantSummary[]
  selectedId: string | null
  onSelect: (id: string) => void
  focus: FocusTarget | null
  userLocation: { lat: number; lng: number } | null
}

/** Color del pin según la valoración media (escala 0-10). */
export function ratingColor(avg: number | null): string {
  if (avg === null) return '#78716c'
  if (avg >= 9) return '#16a34a'
  if (avg >= 7) return '#f59e0b'
  if (avg >= 5) return '#ea580c'
  return '#dc2626'
}

const iconCache = new Map<string, L.DivIcon>()

function makePinIcon(avg: number | null, selected: boolean): L.DivIcon {
  const color = ratingColor(avg)
  const label = avg === null ? '·' : avg >= 9.95 ? '10' : avg.toFixed(1)
  const cacheKey = `${label}|${color}|${selected ? 1 : 0}`
  const cached = iconCache.get(cacheKey)
  if (cached) return cached

  const icon = L.divIcon({
    className: '',
    html: `<div class="bm-pin ${selected ? 'bm-pin--selected' : ''}" style="--pin-color:${color}">${label}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  })
  iconCache.set(cacheKey, icon)
  return icon
}

const userDotIcon = L.divIcon({
  className: '',
  html: '<div class="bm-user-dot"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

/** Vuela hasta el objetivo indicado cada vez que cambia. */
function MapFly({ focus }: { focus: FocusTarget | null }) {
  const map = useMap()
  useEffect(() => {
    if (focus) {
      map.flyTo([focus.lat, focus.lng], focus.zoom ?? 16, { duration: 0.9 })
    }
  }, [focus, map])
  return null
}

/** Recalcula los mosaicos de Leaflet al redimensionar la ventana o girar el móvil. */
function MapResizeHandler() {
  const map = useMap()
  useEffect(() => {
    const container = map.getContainer()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      map.invalidateSize()
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [map])
  return null
}

export default function BurgerMap({
  restaurants,
  selectedId,
  onSelect,
  focus,
  userLocation,
}: BurgerMapProps) {
  return (
    <div
      role="region"
      aria-label="Mapa de hamburgueserías"
      className="h-full w-full"
    >
      <MapContainer
        center={[BADAJOZ_CENTER.lat, BADAJOZ_CENTER.lng]}
        zoom={13}
        scrollWheelZoom
        className="h-full w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {restaurants.map((r) => {
          const isSelected = r.id === selectedId
          return (
            <Marker
              key={r.id}
              position={[r.lat, r.lng]}
              icon={makePinIcon(r.avgRating, isSelected)}
              zIndexOffset={isSelected ? 500 : 0}
              eventHandlers={{ click: () => onSelect(r.id) }}
            >
              <Tooltip direction="top" offset={[0, -14]} className="bm-tooltip">
                {r.name}
              </Tooltip>
            </Marker>
          )
        })}

        {userLocation && (
          <Marker
            position={[userLocation.lat, userLocation.lng]}
            icon={userDotIcon}
            zIndexOffset={600}
          />
        )}

        <MapFly focus={focus} />
        <MapResizeHandler />
      </MapContainer>
    </div>
  )
}
