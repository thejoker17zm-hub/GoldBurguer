'use client'

import { Loader2, LocateFixed, MapPin, Plus } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import type { PickerFocus } from '@/components/map-picker'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { BADAJOZ_ZONE_PRESETS, isWithinBadajozProvince } from '@/lib/geo'
import type { RestaurantWithReviews } from '@/lib/types'

const MapPicker = dynamic(() => import('@/components/map-picker'), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-muted/40">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  ),
})

interface AddRestaurantDialogProps {
  isAdmin?: boolean
  onCreated: (created?: RestaurantWithReviews) => Promise<void>
}

export function AddRestaurantDialog({
  isAdmin = false,
  onCreated,
}: AddRestaurantDialogProps) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [picked, setPicked] = useState<{ lat: number; lng: number } | null>(null)
  const [mapFocus, setMapFocus] = useState<PickerFocus | null>(null)
  const [locating, setLocating] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      setName('')
      setAddress('')
      setPicked(null)
      setMapFocus(null)
      setLocating(false)
      setSubmitting(false)
    }
  }

  const pickedOutsideProvince =
    picked !== null && !isWithinBadajozProvince(picked.lat, picked.lng)

  const handleUseMyLocation = () => {
    if (!('geolocation' in navigator)) {
      toast({
        title: 'Geolocalización no disponible',
        description: 'Tu navegador no permite obtener tu ubicación actual',
        variant: 'destructive',
      })
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setLocating(false)
        if (!isWithinBadajozProvince(loc.lat, loc.lng)) {
          toast({
            title: 'Ubicación fuera de Badajoz',
            description: 'Marca manualmente el punto dentro de la provincia de Badajoz',
            variant: 'destructive',
          })
          return
        }
        setPicked(loc)
        setMapFocus({ ...loc, zoom: 16, key: Date.now() })
      },
      () => {
        setLocating(false)
        toast({
          title: 'No se pudo obtener tu ubicación',
          description: 'Concede permiso de ubicación o marca el punto en el mapa',
          variant: 'destructive',
        })
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2 || address.trim().length < 4) {
      toast({
        title: 'Faltan datos',
        description: 'Escribe el nombre y una dirección válida del local',
        variant: 'destructive',
      })
      return
    }
    if (!picked) {
      toast({
        title: 'Falta la ubicación',
        description: 'Haz clic en el mapa para marcar dónde está',
        variant: 'destructive',
      })
      return
    }
    if (!isWithinBadajozProvince(picked.lat, picked.lng)) {
      toast({
        title: 'Fuera de la provincia de Badajoz',
        description: 'Solo se pueden añadir hamburgueserías de Badajoz y su provincia',
        variant: 'destructive',
      })
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/restaurants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          address: address.trim(),
          lat: picked.lat,
          lng: picked.lng,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as Partial<RestaurantWithReviews> & {
        pending?: boolean
        error?: string
      }
      if (!res.ok) {
        throw new Error(data.error ?? 'No se pudo enviar la hamburguesería')
      }

      setOpen(false)
      if (data.pending) {
        toast({
          title: '¡Propuesta enviada!',
          description: `Hemos avisado a los administradores. En cuanto aprueben «${name.trim()}», aparecerá en el mapa.`,
        })
        return
      }

      toast({
        title: '¡Hamburguesería añadida!',
        description: `${name.trim()} ya está en el mapa`,
      })
      const created =
        typeof data.id === 'string' && typeof data.lat === 'number'
          ? (data as RestaurantWithReviews)
          : undefined
      await onCreated(created)
    } catch (error) {
      toast({
        title: 'Ups, algo salió mal',
        description: error instanceof Error ? error.message : 'Inténtalo de nuevo',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" className="h-9 px-2.5 sm:px-3">
          <Plus className="size-4" />
          <span className="hidden md:inline">Añadir hamburguesería</span>
          <span className="md:hidden text-xs">Añadir</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto bm-scroll">
        <DialogHeader className="pr-8">
          <DialogTitle>Añadir hamburguesería</DialogTitle>
          <DialogDescription>
            {isAdmin
              ? 'Como administrador, el local se publicará directamente en el mapa de Badajoz o su provincia.'
              : 'Cualquiera puede proponer un local de Badajoz o su provincia. Los administradores recibirán un aviso para revisarlo y publicarlo en el mapa.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-name">Nombre</Label>
            <Input
              id="new-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="p. ej. La Capital Burguer"
              maxLength={80}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-address">Dirección</Label>
            <Input
              id="new-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="p. ej. C/ Menacho 12, 06001 Badajoz"
              maxLength={160}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Ubicación en el mapa</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleUseMyLocation}
                disabled={locating}
                className="h-7 text-xs px-2"
              >
                {locating ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="size-3.5" />
                )}
                Estoy aquí
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BADAJOZ_ZONE_PRESETS.map((zone) => (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() =>
                    setMapFocus({
                      lat: zone.lat,
                      lng: zone.lng,
                      zoom: zone.zoom,
                      key: Date.now(),
                    })
                  }
                  className="rounded-full border border-border bg-secondary/60 hover:border-primary/60 hover:bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium transition-colors"
                >
                  {zone.label}
                </button>
              ))}
            </div>
            <div className="h-52 sm:h-56 rounded-md border overflow-hidden relative isolate">
              {open && (
                <MapPicker
                  value={picked}
                  onChange={setPicked}
                  focus={mapFocus}
                />
              )}
            </div>
            <p
              className={
                pickedOutsideProvince
                  ? 'text-xs text-destructive flex items-center gap-1'
                  : 'text-xs text-muted-foreground flex items-center gap-1'
              }
            >
              <MapPin className="size-3 shrink-0" />
              {pickedOutsideProvince
                ? 'Ese punto está fuera de la provincia de Badajoz. Marca dentro de la provincia.'
                : picked
                  ? `Marcado: ${picked.lat.toFixed(5)}, ${picked.lng.toFixed(5)}`
                  : 'Elige una zona arriba o haz clic directo en el mapa'}
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting || pickedOutsideProvince}>
              <Plus className="size-4" />
              {submitting
                ? 'Enviando...'
                : isAdmin
                  ? 'Añadir al mapa'
                  : 'Enviar para aprobación'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
