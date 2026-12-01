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
    return () => clearTimeout(t)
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
}

/** Mini-mapa completo para marcar la ubicación de un nuevo local. */
export default function MapPicker({ value, onChange, focus }: MapPickerProps) {
  return (
    <MapContainer
      center={[BADAJOZ_CENTER.lat, BADAJOZ_CENTER.lng]}
      zoom={14}
      scrollWheelZoom
      className="h-full w-full cursor-crosshair z-0"
    >
      <MapPickerInner value={value} onChange={onChange} focus={focus} />
    </MapContainer>
  )
}
