import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyAdminRequest } from '@/lib/admin-auth'
import { db } from '@/lib/db'

const bodySchema = z.object({
  pin: z.string().trim().max(100).optional(),
  isAdmin: z.boolean(),
})

/** Concede o retira permisos de administrador a un usuario registrado. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const body = await req.json().catch(() => null)
    const authError = await verifyAdminRequest(req, body?.pin)
    if (authError) return authError

    const parsed = bodySchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 })
    }

    const { id } = await params
    const existing = await db.user.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { error: 'Usuario no encontrado' },
        { status: 404 },
      )
    }

    const updated = await db.user.update({
      where: { id },
      data: { isAdmin: parsed.data.isAdmin },
      select: { id: true, isAdmin: true },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('PATCH /api/admin/users/[id]/admin error:', error)
    return NextResponse.json(
      { error: 'No se pudo actualizar el permiso de administrador' },
      { status: 500 },
    )
  }
}
