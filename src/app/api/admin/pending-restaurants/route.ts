import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminRequest } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import type { PendingRestaurantItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

/** Lista los locales propuestos por usuarios que esperan aprobación de un administrador. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as { pin?: unknown } | null
    const authError = await verifyAdminRequest(req, body?.pin)
    if (authError) return authError

    const rows = await db.restaurant.findMany({
      where: { status: 'PENDING' },
      select: {
        id: true,
        name: true,
        address: true,
        lat: true,
        lng: true,
        submittedByName: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    })

    const pending: PendingRestaurantItem[] = rows.map((r) => ({
      id: r.id,
      name: r.name,
      address: r.address,
      lat: r.lat,
      lng: r.lng,
      submittedByName: r.submittedByName,
      createdAt: r.createdAt.toISOString(),
    }))

    return NextResponse.json({ pending })
  } catch (error) {
    console.error('POST /api/admin/pending-restaurants error:', error)
    return NextResponse.json(
      { error: 'No se pudieron cargar las solicitudes pendientes' },
      { status: 500 },
    )
  }
}
