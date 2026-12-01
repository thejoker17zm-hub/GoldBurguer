# Gold Burguer · contexto para el agente

## Qué es este proyecto

**Gold Burguer**: mapa interactivo colaborativo de hamburgueserías de Badajoz (capital y provincia). La gente consulta el mapa y, tras crear una cuenta sencilla, publica reseñas valorando cada local con estrellas de 1 a 10.

- Estética: **negro y dorado**. Color primario dorado `oklch(0.79 0.15 85)`, texto dorado con la clase `.bm-gold-text`. Toda la interfaz y los textos en **español**.
- Stack: Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + shadcn/ui + Lucide + Prisma (PostgreSQL / Neon en producción) + Leaflet/react-leaflet (cargado con `ssr: false`).
- Semilla inicial: los 25 locales reales de Badajoz y provincia viven en `src/lib/seed-data.ts` y se siembran de forma segura e idempotente (`src/lib/ensure-seeded.ts` y `prisma/seed.ts`).

## Comandos

```bash
npm install          # instalar dependencias (genera Prisma Client)
npm run dev          # desarrollo -> http://localhost:3000
npm run typecheck    # comprobar tipos TypeScript
npm run lint         # comprobar reglas ESLint
npm run build        # compilación de producción (ejecuta prisma db push si hay DATABASE_URL)
npm run start        # arrancar en producción
```

## Sistema de valoraciones, premios y rangos (no romperlo)

1. **Estrellas 1–10** y **media ponderada**, definida ÚNICAMENTE en `src/lib/criteria.ts`:
   comida ×2, trato ×2, limpieza ×1, velocidad ×1, precio-calidad ×1, acompañantes ×1.
2. **«La Burguer del Año»** (`src/lib/awards.ts`, `/api/annual-ranking`, `burger-of-the-year-dialog.tsx`):
   - Cada reseña cuenta para la media global del local y para el ranking del año natural en que se publicó (zona horaria `Europe/Madrid`).
   - El año en curso se muestra como clasificación provisional (`isClosed = false`).
   - Al cerrarse cada año natural (`isClosed = true`), la ganadora conserva **para siempre** la condecoración «La Burguer del Año <año>» en su ficha y tarjetas (`RestaurantBadges`).
3. **Rangos de las personas (usuarios)** (`src/lib/ranks.ts`, `user-badges.tsx`, `auth-account-dialog.tsx`):
   - Según el número total de reseñas publicadas por cada usuario: 10 -> Bronce, 20 -> Plata, 30 -> Oro, 40 -> Platino, 50 -> Diamante (umbrales centralizados en `USER_RANKS` para poder ajustarlos fácilmente en el futuro).
   - Máximo 1 reseña por usuario, local y año natural (evita farmear rangos y permite valorar de nuevo en años siguientes).
4. **Rango especial «Esmeralda» para personas**:
   - Solo el administrador con `ADMIN_PIN` (`src/lib/admin.ts`, obligatorio en producción sin clave por defecto) puede concederlo o quitarlo desde **Panel Esmeralda (Admin)** (`admin-esmeralda-dialog.tsx`, `/api/admin/users` y `/api/admin/users/[id]/esmeralda`), para ponérselo a sí mismo y a las personas que elija.
5. **Cuentas y sesiones**:
   - Autenticación propia sin servicios externos en `src/lib/auth.ts` (`scrypt` + cookie `HttpOnly` con hash SHA-256 en tabla `Session`).
