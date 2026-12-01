import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminRequest } from '@/lib/admin-auth'
import { parseRatings } from '@/lib/criteria'
import { db } from '@/lib/db'
import type { AdminReviewItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

/** Lista todas las reseñas para que un administrador pueda revisarlas, editarlas o borrarlas. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as { pin?: unknown } | null
    const authError = await verifyAdminRequest(req, body?.pin)
    if (authError) return authError

    const rows = await db.review.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        restaurant: { select: { id: true, name: true } },
        user: {
          select: {
            displayName: true,
            isEsmeralda: true,
            _count: { select: { reviews: true } },
          },
        },
      },
    })

    const reviews: AdminReviewItem[] = rows.map((rev) => ({
      id: rev.id,
      userId: rev.userId ?? null,
      restaurantId: rev.restaurant.id,
      restaurantName: rev.restaurant.name,
      author: rev.user?.displayName ?? rev.author,
      authorReviewCount: rev.user?._count.reviews ?? 0,
      authorIsEsmeralda: rev.user?.isEsmeralda ?? false,
      ratings: parseRatings(rev.ratings),
      overall: rev.overall,
      comment: rev.comment,
      createdAt: rev.createdAt.toISOString(),
    }))

    return NextResponse.json({ reviews })
  } catch (error) {
    console.error('POST /api/admin/reviews error:', error)
    return NextResponse.json(
      { error: 'No se pudieron cargar las reseñas' },
      { status: 500 },
    )
  }
}
