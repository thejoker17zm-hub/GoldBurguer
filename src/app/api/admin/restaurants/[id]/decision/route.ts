import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyAdminRequest } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { isWithinBadajozProvince } from '@/lib/geo'
import { cleanWhitespace, normalizeText } from '@/lib/text'

const decisionSchema = z.object({
  pin: z.string().trim().max(100).optional(),
  decision: z.enum(['approve', 'reject']),
  name: z
    .string()
    .transform(cleanWhitespace)
    .pipe(
      z
        .string()
        .min(2, 'El nombre debe tener al menos 2 caracteres')
        .max(80, 'El nombre no puede superar los 80 caracteres'),
    )
    .optional(),
  address: z
    .string()
    .transform(cleanWhitespace)
    .pipe(
      z
        .string()
        .min(4, 'Introduce una dirección válida')
        .max(160, 'La dirección no puede superar los 160 caracteres'),
    )
    .optional(),
  lat: z.number().finite().min(-90).max(90).optional(),
  lng: z.number().finite().min(-180).max(180).optional(),
})

/** Permite a cualquier administrador aceptar (publicar) o rechazar un local propuesto. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const body = await req.json().catch(() => null)
    const authError = await verifyAdminRequest(req, body?.pin)
    if (authError) return authError

    const parsed = decisionSchema.safeParse(body)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    const { id } = await params
    const existing = await db.restaurant.findUnique({ where: { id } })
    if (!existing || existing.status !== 'PENDING') {
      return NextResponse.json(
        { error: 'Esta solicitud ya fue revisada por otro administrador' },
        { status: 409 },
      )
    }

    if (parsed.data.decision === 'reject') {
      await db.restaurant.delete({ where: { id } })
      return NextResponse.json({ rejectedId: existing.id, name: existing.name })
    }

    const finalName = parsed.data.name ?? existing.name
    const finalAddress = parsed.data.address ?? existing.address
    const finalLat = parsed.data.lat ?? existing.lat
    const finalLng = parsed.data.lng ?? existing.lng

    if (!isWithinBadajozProvince(finalLat, finalLng)) {
      return NextResponse.json(
        { error: 'La ubicación debe estar dentro de la provincia de Badajoz' },
        { status: 400 },
      )
    }

    const approvedOthers = await db.restaurant.findMany({
      where: { id: { not: id }, status: 'APPROVED' },
      select: { name: true },
    })
    const normalizedName = normalizeText(finalName)
    const duplicate = approvedOthers.find(
      (item) => normalizeText(item.name) === normalizedName,
    )
    if (duplicate) {
      return NextResponse.json(
        { error: `Ya existe un local publicado llamado «${duplicate.name}»` },
        { status: 409 },
      )
    }

    const updated = await db.restaurant.update({
      where: { id },
      data: {
        status: 'APPROVED',
        name: finalName,
        address: finalAddress,
        lat: finalLat,
        lng: finalLng,
      },
      select: { id: true, name: true, address: true, lat: true, lng: true },
    })

    return NextResponse.json({ approved: updated })
  } catch (error) {
    console.error('PATCH /api/admin/restaurants/[id]/decision error:', error)
    return NextResponse.json(
      { error: 'No se pudo procesar la solicitud' },
      { status: 500 },
    )
  }
}
