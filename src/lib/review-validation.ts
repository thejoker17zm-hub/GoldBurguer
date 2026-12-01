import { z } from 'zod'
import { CRITERIA, MAX_RATING } from '@/lib/criteria'
import type { RatingsMap } from '@/lib/criteria'

/** Validación compartida para crear o editar una reseña (1-10 estrellas + comentario). */
export const ratingsSchema = z
  .record(z.string(), z.unknown())
  .superRefine((raw, ctx) => {
    for (const c of CRITERIA) {
      const val = raw[c.id]
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        ctx.addIssue({
          code: 'custom',
          message: `Falta puntuar: ${c.label}`,
        })
        return
      }
      if (!Number.isInteger(val)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Las estrellas deben ser un número entero',
        })
        return
      }
      if (val < 1) {
        ctx.addIssue({
          code: 'custom',
          message: `La nota mínima en ${c.label} es 1 estrella`,
        })
        return
      }
      if (val > MAX_RATING) {
        ctx.addIssue({
          code: 'custom',
          message: `La nota máxima en ${c.label} es ${MAX_RATING} estrellas`,
        })
        return
      }
    }
  })
  .transform((raw) => {
    const clean: RatingsMap = {}
    for (const c of CRITERIA) {
      clean[c.id] = raw[c.id] as number
    }
    return clean
  })

export const reviewPayloadSchema = z.object({
  ratings: ratingsSchema,
  comment: z
    .string()
    .trim()
    .min(3, 'Escribe una opinión un poco más detallada')
    .max(600, 'Máximo 600 caracteres'),
})
