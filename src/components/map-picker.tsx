'use client'

import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect } from 'react'
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import { BADAJOZ_CENTER } from '@/lib/geo'

export interface PickerFocus {
  lat: number
  lng: number
  zoom: number
  key: number
}

const pinIcon = L.divIcon({
  className: '',
  html: '<div class="bm-pin" style="--pin-color:#d4af37"></div>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
})

interface MapPickerInnerProps {
  value: { lat: number; lng: number } | null
  onChange: (value: { lat: number; lng: number }) => void
  focus: PickerFocus | null
}

function MapPickerInner({ value, onChange, focus }: MapPickerInnerProps) {
  const map = useMap()

  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 120)
    const container = map.getContainer()
    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => map.invalidateSize())
      observer.observe(container)
    }
    return () => {
      clearTimeout(t)
      observer?.disconnect()
    }
  }, [map])

  useEffect(() => {
    if (focus) {
      map.flyTo([focus.lat, focus.lng], focus.zoom, { duration: 0.65 })
    }
  }, [focus, map])

  useMapEvents({
    click(e) {
      onChange({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })

  return (
    <>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {value && <Marker position={[value.lat, value.lng]} icon={pinIcon} />}
    </>
  )
}

interface MapPickerProps {
  value: { lat: number; lng: number } | null
  onChange: (value: { lat: number; lng: number }) => void
  focus: PickerFocus | null
  initialCenter?: { lat: number; lng: number }
  initialZoom?: number
}

/** Mini-mapa completo para marcar o corregir la ubicación de un local. */
export default function MapPicker({
  value,
  onChange,
  focus,
  initialCenter = BADAJOZ_CENTER,
  initialZoom = 14,
}: MapPickerProps) {
  return (
    <div className="h-full w-full">
      <MapContainer
        center={[initialCenter.lat, initialCenter.lng]}
        zoom={initialZoom}
        scrollWheelZoom
        className="h-full w-full cursor-crosshair z-0"
      >
        <MapPickerInner value={value} onChange={onChange} focus={focus} />
      </MapContainer>
    </div>
  )
}
