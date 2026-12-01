import { NextRequest, NextResponse } from 'next/server'
import { computeAwardsByRestaurant } from '@/lib/awards'
import { db } from '@/lib/db'
import { ensureSeeded } from '@/lib/ensure-seeded'
import { mapRestaurantWithReviews } from '@/lib/restaurant-mapper'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await ensureSeeded()
    const { id } = await params

    const restaurant = await db.restaurant.findUnique({
      where: { id },
      include: {
        reviews: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: {
                displayName: true,
                isEsmeralda: true,
                _count: { select: { reviews: true } },
              },
            },
          },
        },
      },
    })

    if (!restaurant || restaurant.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'Hamburguesería no encontrada' },
        { status: 404 },
      )
    }

    // Consulta ligera (solo notas y fechas) para calcular condecoraciones anuales.
    const allForAwards = await db.restaurant.findMany({
      where: { status: 'APPROVED' },
      select: {
        id: true,
        name: true,
        address: true,
        reviews: { select: { overall: true, createdAt: true } },
      },
    })

    const awards = computeAwardsByRestaurant(allForAwards)
    return NextResponse.json(
      mapRestaurantWithReviews(restaurant, awards.get(restaurant.id) ?? []),
    )
  } catch (error) {
    console.error('GET /api/restaurants/[id] error:', error)
    return NextResponse.json(
      { error: 'No se pudo cargar la hamburguesería' },
      { status: 500 },
    )
  }
}
