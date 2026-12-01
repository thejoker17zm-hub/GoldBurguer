import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/auth'
import { computeAwardsByRestaurant } from '@/lib/awards'
import { db } from '@/lib/db'
import { ensureSeeded } from '@/lib/ensure-seeded'
import { haversineKm, isWithinBadajozProvince } from '@/lib/geo'
import { consumeRateLimit, getClientIp, peekRateLimit } from '@/lib/rate-limit'
import { mapRestaurantWithReviews } from '@/lib/restaurant-mapper'
import { cleanWhitespace, normalizeText } from '@/lib/text'
import type { RestaurantWithReviews } from '@/lib/types'

export const dynamic = 'force-dynamic'

const CREATE_LIMIT = 3
const CREATE_WINDOW_MS = 60 * 60 * 1000

const createRestaurantSchema = z.object({
  name: z
    .string()
    .transform(cleanWhitespace)
    .pipe(
      z
        .string()
        .min(2, 'El nombre debe tener al menos 2 caracteres')
        .max(80, 'El nombre no puede superar los 80 caracteres'),
    ),
  address: z
    .string()
    .transform(cleanWhitespace)
    .pipe(
      z
        .string()
        .min(4, 'Introduce una dirección válida')
        .max(160, 'La dirección no puede superar los 160 caracteres'),
    ),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
})

export async function GET() {
  try {
    await ensureSeeded()
    const restaurants = await db.restaurant.findMany({
      where: { status: 'APPROVED' },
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
      orderBy: { createdAt: 'asc' },
    })

    const awards = computeAwardsByRestaurant(restaurants)
    const mapped: RestaurantWithReviews[] = restaurants.map((r) =>
      mapRestaurantWithReviews(r, awards.get(r.id) ?? []),
    )

    return NextResponse.json(mapped)
  } catch (error) {
    console.error('GET /api/restaurants error:', error)
    return NextResponse.json(
      { error: 'No se pudieron cargar las hamburgueserías' },
      { status: 500 },
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser()
    const isAdminUser = Boolean(currentUser?.isAdmin)

    const ip = getClientIp(req)
    const rateKey = `create-restaurant:${ip}`
    if (!isAdminUser) {
      const preCheck = peekRateLimit(rateKey, CREATE_LIMIT)
      if (!preCheck.allowed) {
        return NextResponse.json(
          {
            error:
              'Has enviado varios locales seguidos. Espera un poco antes de proponer otro.',
          },
          {
            status: 429,
            headers: { 'Retry-After': String(preCheck.retryAfterSeconds) },
          },
        )
      }
    }

    const body = await req.json().catch(() => null)
    const parsed = createRestaurantSchema.safeParse(body)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    const { name, address, lat, lng } = parsed.data
    if (!isWithinBadajozProvince(lat, lng)) {
      return NextResponse.json(
        { error: 'La ubicación debe estar dentro de la provincia de Badajoz' },
        { status: 400 },
      )
    }

    await ensureSeeded()
    const existing = await db.restaurant.findMany({
      select: { name: true, lat: true, lng: true, status: true },
    })
    const normalizedName = normalizeText(name)
    const duplicate = existing.find(
      (item) =>
        normalizeText(item.name) === normalizedName ||
        haversineKm({ lat, lng }, item) < 0.03,
    )
    if (duplicate) {
      const message =
        duplicate.status === 'PENDING'
          ? `Ya hay una solicitud pendiente de revisión para «${duplicate.name}»`
          : `Ya existe una hamburguesería parecida en el mapa («${duplicate.name}»)`
      return NextResponse.json({ error: message }, { status: 409 })
    }

    if (!isAdminUser) {
      const limit = consumeRateLimit(rateKey, CREATE_LIMIT, CREATE_WINDOW_MS)
      if (!limit.allowed) {
        return NextResponse.json(
          {
            error:
              'Has enviado varios locales seguidos. Espera un poco antes de proponer otro.',
          },
          {
            status: 429,
            headers: { 'Retry-After': String(limit.retryAfterSeconds) },
          },
        )
      }
    }

    const status = isAdminUser ? 'APPROVED' : 'PENDING'
    const restaurant = await db.restaurant.create({
      data: {
        name,
        address,
        lat,
        lng,
        status,
        submittedByName: currentUser?.displayName ?? null,
      },
    })

    if (status === 'PENDING') {
      return NextResponse.json(
        {
          pending: true,
          id: restaurant.id,
          name: restaurant.name,
          address: restaurant.address,
        },
        { status: 202 },
      )
    }

    const mapped: RestaurantWithReviews & { pending: false } = {
      id: restaurant.id,
      name: restaurant.name,
      address: restaurant.address,
      lat: restaurant.lat,
      lng: restaurant.lng,
      awardYears: [],
      avgRating: null,
      reviewCount: 0,
      criteriaAverages: null,
      reviews: [],
      pending: false,
    }

    return NextResponse.json(mapped, { status: 201 })
  } catch (error) {
    console.error('POST /api/restaurants error:', error)
    return NextResponse.json(
      { error: 'No se pudo enviar la hamburguesería' },
      { status: 500 },
    )
  }
}
