import { NextResponse } from 'next/server'
import { computeAnnualRankings } from '@/lib/awards'
import { db } from '@/lib/db'
import { ensureSeeded } from '@/lib/ensure-seeded'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await ensureSeeded()
    const restaurants = await db.restaurant.findMany({
      where: { status: 'APPROVED' },
      select: {
        id: true,
        name: true,
        address: true,
        reviews: { select: { overall: true, createdAt: true } },
      },
    })

    const years = computeAnnualRankings(restaurants)
    return NextResponse.json({ years })
  } catch (error) {
    console.error('GET /api/annual-ranking error:', error)
    return NextResponse.json(
      { error: 'No se pudo cargar el ranking anual' },
      { status: 500 },
    )
  }
}
