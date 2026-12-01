import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { getMadridYear } from '@/lib/awards'
import { overallFromRatings } from '@/lib/criteria'
import { db } from '@/lib/db'
import { consumeRateLimit, getClientIp, peekRateLimit } from '@/lib/rate-limit'
import { reviewPayloadSchema } from '@/lib/review-validation'
import type { ReviewData } from '@/lib/types'

const GLOBAL_REVIEW_LIMIT = 8
const GLOBAL_REVIEW_WINDOW_MS = 10 * 60 * 1000

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) {
      return NextResponse.json(
        {
          error:
            'Inicia sesión o crea una cuenta para publicar tu reseña y acumular rango',
        },
        { status: 401 },
      )
    }

    const ip = getClientIp(req)
    const globalKey = `create-review:${ip}`
    const preGlobal = peekRateLimit(globalKey, GLOBAL_REVIEW_LIMIT)
    if (!preGlobal.allowed) {
      return NextResponse.json(
        { error: 'Has publicado varias reseñas seguidas. Espera unos minutos.' },
        {
          status: 429,
          headers: { 'Retry-After': String(preGlobal.retryAfterSeconds) },
        },
      )
    }

    const { id } = await params
    const body = await req.json().catch(() => null)
    const parsed = reviewPayloadSchema.safeParse(body)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    const restaurant = await db.restaurant.findUnique({ where: { id } })
    if (!restaurant || restaurant.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'Hamburguesería no encontrada' },
        { status: 404 },
      )
    }

    // Evita farmear rangos o alterar la media votando varias veces el mismo año en el mismo local.
    const currentYear = getMadridYear()
    const userReviewsHere = await db.review.findMany({
      where: { restaurantId: id, userId: currentUser.id },
      select: { createdAt: true },
    })
    const alreadyReviewedThisYear = userReviewsHere.some(
      (rev) => getMadridYear(rev.createdAt) === currentYear,
    )
    if (alreadyReviewedThisYear) {
      return NextResponse.json(
        {
          error: `Ya has valorado esta hamburguesería en ${currentYear}. Puedes editar tu reseña o volver a valorarla el año que viene.`,
        },
        { status: 409 },
      )
    }

    const globalLimit = consumeRateLimit(
      globalKey,
      GLOBAL_REVIEW_LIMIT,
      GLOBAL_REVIEW_WINDOW_MS,
    )
    if (!globalLimit.allowed) {
      return NextResponse.json(
        { error: 'Has publicado varias reseñas seguidas. Espera unos minutos.' },
        {
          status: 429,
          headers: { 'Retry-After': String(globalLimit.retryAfterSeconds) },
        },
      )
    }

    const { ratings, comment } = parsed.data
    const overall = overallFromRatings(ratings) ?? 0

    const review = await db.review.create({
      data: {
        restaurantId: id,
        userId: currentUser.id,
        author: currentUser.displayName,
        ratings: JSON.stringify(ratings),
        overall,
        comment,
      },
    })

    const reviews = await db.review.findMany({
      where: { restaurantId: id },
      select: { overall: true },
    })
    const count = reviews.length
    const avg =
      count > 0 ? reviews.reduce((s, rev) => s + rev.overall, 0) / count : null

    const mapped: ReviewData & { avgRating: number | null; reviewCount: number } = {
      id: review.id,
      userId: currentUser.id,
      author: currentUser.displayName,
      authorReviewCount: currentUser.reviewCount + 1,
      authorIsEsmeralda: currentUser.isEsmeralda,
      ratings,
      overall,
      comment: review.comment,
      createdAt: review.createdAt.toISOString(),
      avgRating: avg === null ? null : Math.round(avg * 10) / 10,
      reviewCount: count,
    }

    return NextResponse.json(mapped, { status: 201 })
  } catch (error) {
    console.error('POST /api/restaurants/[id]/reviews error:', error)
    return NextResponse.json(
      { error: 'No se pudo publicar la reseña' },
      { status: 500 },
    )
  }
}
