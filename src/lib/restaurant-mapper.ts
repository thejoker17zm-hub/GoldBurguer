import { averageByCriterion, parseRatings } from '@/lib/criteria'
import type { RestaurantWithReviews } from '@/lib/types'

interface DbReviewRow {
  id: string
  userId: string | null
  author: string
  ratings: string
  overall: number
  comment: string
  createdAt: Date
  user?: {
    displayName: string
    isEsmeralda: boolean
    _count: { reviews: number }
  } | null
}

interface DbRestaurantRow {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  reviews: DbReviewRow[]
}

export function mapRestaurantWithReviews(
  restaurant: DbRestaurantRow,
  awardYears: number[],
): RestaurantWithReviews {
  const { reviews } = restaurant
  const count = reviews.length
  const avg =
    count > 0 ? reviews.reduce((sum, rev) => sum + rev.overall, 0) / count : null

  return {
    id: restaurant.id,
    name: restaurant.name,
    address: restaurant.address,
    lat: restaurant.lat,
    lng: restaurant.lng,
    awardYears,
    avgRating: avg === null ? null : Math.round(avg * 10) / 10,
    reviewCount: count,
    criteriaAverages: averageByCriterion(reviews),
    reviews: reviews.map((rev) => ({
      id: rev.id,
      userId: rev.userId ?? null,
      author: rev.user?.displayName ?? rev.author,
      authorReviewCount: rev.user?._count.reviews ?? 0,
      authorIsEsmeralda: rev.user?.isEsmeralda ?? false,
      ratings: parseRatings(rev.ratings),
      overall: rev.overall,
      comment: rev.comment,
      createdAt: rev.createdAt.toISOString(),
    })),
  }
}
