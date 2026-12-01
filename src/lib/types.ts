import type { RatingsMap } from '@/lib/criteria'

export interface UserProfile {
  id: string
  username: string
  displayName: string
  isEsmeralda: boolean
  isAdmin: boolean
  reviewCount: number
}

export interface AdminUserItem extends UserProfile {
  createdAt: string
}

export interface ReviewData {
  id: string
  userId: string | null
  author: string
  authorReviewCount: number
  authorIsEsmeralda: boolean
  ratings: RatingsMap
  overall: number
  comment: string
  createdAt: string
}

export interface AdminReviewItem extends ReviewData {
  restaurantId: string
  restaurantName: string
}

export interface PendingRestaurantItem {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  submittedByName: string | null
  createdAt: string
}

export interface RestaurantSummary {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  avgRating: number | null
  reviewCount: number
  /** Media por criterio (de todas las reseñas), p. ej. { comida: 8.7 } */
  criteriaAverages: RatingsMap | null
  /** Años naturales ya cerrados en los que este local ganó «La Burguer del Año» (permanente). */
  awardYears: number[]
}

export interface RestaurantWithReviews extends RestaurantSummary {
  reviews: ReviewData[]
}

/** Un local dentro del ranking de un año («La Burguer del Año»). */
export interface AnnualEntry {
  restaurantId: string
  name: string
  address: string
  /** Media de las notas globales de las reseñas publicadas ESE año. */
  avgRating: number
  reviewCount: number
}

/** Ranking completo de un año natural, ordenado de mejor a peor. */
export interface AnnualRankingYear {
  year: number
  /** true si el año natural ya terminó y la ganadora tiene la condecoración permanente. */
  isClosed: boolean
  entries: AnnualEntry[]
}
