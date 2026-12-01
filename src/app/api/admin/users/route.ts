import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminRequest } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import type { AdminUserItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

/** Lista los usuarios registrados para gestionar Esmeralda y permisos de Administrador. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as { pin?: unknown } | null
    const authError = await verifyAdminRequest(req, body?.pin)
    if (authError) return authError

    const users = await db.user.findMany({
      select: {
        id: true,
        username: true,
        displayName: true,
        isEsmeralda: true,
        isAdmin: true,
        createdAt: true,
        _count: { select: { reviews: true } },
      },
      orderBy: [{ isAdmin: 'desc' }, { isEsmeralda: 'desc' }, { createdAt: 'desc' }],
    })

    const mapped: AdminUserItem[] = users.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      isEsmeralda: u.isEsmeralda,
      isAdmin: u.isAdmin,
      reviewCount: u._count.reviews,
      createdAt: u.createdAt.toISOString(),
    }))

    return NextResponse.json({ users: mapped })
  } catch (error) {
    console.error('POST /api/admin/users error:', error)
    return NextResponse.json(
      { error: 'No se pudieron cargar los usuarios' },
      { status: 500 },
    )
  }
}
