import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const user = await getCurrentUser()
    const pendingRestaurantsCount = user?.isAdmin
      ? await db.restaurant.count({ where: { status: 'PENDING' } })
      : 0
    return NextResponse.json({ user, pendingRestaurantsCount })
  } catch (error) {
    console.error('GET /api/auth/me error:', error)
    return NextResponse.json(
      { user: null, pendingRestaurantsCount: 0 },
      { status: 500 },
    )
  }
}
