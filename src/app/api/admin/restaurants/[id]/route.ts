import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyAdminRequest } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { isWithinBadajozProvince } from '@/lib/geo'
import { cleanWhitespace, normalizeText } from '@/lib/text'

const updateRestaurantSchema = z.object({
  pin: z.string().trim().min(1).max(100),
  name: z
    .string()
    .transform(cleanWhitespace)
    .pipe(
      z
        .string()
        .min(2, 'El nombre debe tener al menos 2 caracteres')
        .max(80, 'El nombre no puede superar los 80 caracteres'),
    ),
  address: z
    .string()
    .transform(cleanWhitespace)
    .pipe(
      z
        .string()
        .min(4, 'Introduce una dirección válida')
        .max(160, 'La dirección no puede superar los 160 caracteres'),
    ),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
})

/** Actualiza nombre, dirección y ubicación de un local conservando sus reseñas. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const body = await req.json().catch(() => null)
    const authError = verifyAdminRequest(req, body?.pin)
    if (authError) return authError

    const parsed = updateRestaurantSchema.safeParse(body)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    const { name, address, lat, lng } = parsed.data
    if (!isWithinBadajozProvince(lat, lng)) {
      return NextResponse.json(
        { error: 'La ubicación debe estar dentro de la provincia de Badajoz' },
        { status: 400 },
      )
    }

    const { id } = await params
    const existing = await db.restaurant.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { error: 'Hamburguesería no encontrada' },
        { status: 404 },
      )
    }

    const others = await db.restaurant.findMany({
      where: { id: { not: id } },
      select: { name: true },
    })
    const normalizedName = normalizeText(name)
    const duplicate = others.find(
      (item) => normalizeText(item.name) === normalizedName,
    )
    if (duplicate) {
      return NextResponse.json(
        { error: `Ya existe otro local llamado «${duplicate.name}»` },
        { status: 409 },
      )
    }

    const updated = await db.restaurant.update({
      where: { id },
      data: { name, address, lat, lng },
      select: { id: true, name: true, address: true, lat: true, lng: true },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('PATCH /api/admin/restaurants/[id] error:', error)
    return NextResponse.json(
      { error: 'No se pudo actualizar la hamburguesería' },
      { status: 500 },
    )
  }
}

/** Elimina definitivamente una hamburguesería (por ejemplo si ha cerrado). */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const headerPin = req.headers.get('x-admin-pin')
    const body = headerPin
      ? null
      : ((await req.json().catch(() => null)) as { pin?: unknown } | null)
    const authError = verifyAdminRequest(req, headerPin ?? body?.pin)
    if (authError) return authError

    const { id } = await params
    const existing = await db.restaurant.findUnique({
      where: { id },
      select: { id: true, name: true },
    })
    if (!existing) {
      return NextResponse.json(
        { error: 'Hamburguesería no encontrada' },
        { status: 404 },
      )
    }

    await db.restaurant.delete({ where: { id } })

    return NextResponse.json({ deletedId: existing.id, name: existing.name })
  } catch (error) {
    console.error('DELETE /api/admin/restaurants/[id] error:', error)
    return NextResponse.json(
      { error: 'No se pudo borrar la hamburguesería' },
      { status: 500 },
    )
  }
}
