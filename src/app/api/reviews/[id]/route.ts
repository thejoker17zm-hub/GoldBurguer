import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminRequest } from '@/lib/admin-auth'
import { getCurrentUser } from '@/lib/auth'
import { overallFromRatings } from '@/lib/criteria'
import { db } from '@/lib/db'
import { reviewPayloadSchema } from '@/lib/review-validation'

/**
 * Edita una reseña existente (estrellas por ámbito y comentario).
 * Permitido al propio autor de la reseña o a cualquier administrador.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = (await req.json().catch(() => null)) as
      | { pin?: unknown; ratings?: unknown; comment?: unknown }
      | null

    const existing = await db.review.findUnique({
      where: { id },
      select: { id: true, userId: true },
    })
    if (!existing) {
      return NextResponse.json(
        { error: 'Reseña no encontrada' },
        { status: 404 },
      )
    }

    const currentUser = await getCurrentUser()
    const isAuthor = Boolean(currentUser && existing.userId === currentUser.id)
    const isAdminSession = Boolean(currentUser?.isAdmin)

    if (!isAuthor && !isAdminSession) {
      const hasPin = Boolean(body?.pin || req.headers.get('x-admin-pin'))
      if (hasPin) {
        const authError = await verifyAdminRequest(req, body?.pin)
        if (authError) return authError
      } else if (!currentUser) {
        return NextResponse.json(
          { error: 'Inicia sesión para editar tu reseña' },
          { status: 401 },
        )
      } else {
        return NextResponse.json(
          { error: 'No tienes permiso para editar esta reseña' },
          { status: 403 },
        )
      }
    }

    const parsed = reviewPayloadSchema.safeParse({
      ratings: body?.ratings,
      comment: body?.comment,
    })
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    const { ratings, comment } = parsed.data
    const overall = overallFromRatings(ratings) ?? 0

    const updated = await db.review.update({
      where: { id },
      data: {
        ratings: JSON.stringify(ratings),
        overall,
        comment,
      },
      select: {
        id: true,
        ratings: true,
        overall: true,
        comment: true,
      },
    })

    return NextResponse.json({
      id: updated.id,
      ratings,
      overall: updated.overall,
      comment: updated.comment,
    })
  } catch (error) {
    console.error('PATCH /api/reviews/[id] error:', error)
    return NextResponse.json(
      { error: 'No se pudo actualizar la reseña' },
      { status: 500 },
    )
  }
}

/**
 * Elimina definitivamente una reseña.
 * Permitido al propio autor de la reseña o a cualquier administrador.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = (await req.json().catch(() => null)) as { pin?: unknown } | null

    const existing = await db.review.findUnique({
      where: { id },
      select: { id: true, userId: true },
    })
    if (!existing) {
      return NextResponse.json(
        { error: 'Reseña no encontrada' },
        { status: 404 },
      )
    }

    const currentUser = await getCurrentUser()
    const isAuthor = Boolean(currentUser && existing.userId === currentUser.id)
    const isAdminSession = Boolean(currentUser?.isAdmin)

    if (!isAuthor && !isAdminSession) {
      const hasPin = Boolean(body?.pin || req.headers.get('x-admin-pin'))
      if (hasPin) {
        const authError = await verifyAdminRequest(req, body?.pin)
        if (authError) return authError
      } else if (!currentUser) {
        return NextResponse.json(
          { error: 'Inicia sesión para borrar tu reseña' },
          { status: 401 },
        )
      } else {
        return NextResponse.json(
          { error: 'No tienes permiso para borrar esta reseña' },
          { status: 403 },
        )
      }
    }

    await db.review.delete({ where: { id } })
    return NextResponse.json({ deletedId: existing.id })
  } catch (error) {
    console.error('DELETE /api/reviews/[id] error:', error)
    return NextResponse.json(
      { error: 'No se pudo borrar la reseña' },
      { status: 500 },
    )
  }
}
