# Cómo subir Gold Burguer a Vercel (guía sencilla paso a paso)

No hace falta instalar programas complejos ni tocar código: Vercel compila la web en la nube automáticamente.

---

## Paso 1 · Subir esta carpeta a GitHub

1. Entra en [github.com](https://github.com) e inicia sesión (o crea una cuenta gratuita).
2. Pulsa **New** (Crear repositorio nuevo), llámalo `gold-burguer` (público o privado) y créalo vacío.
3. En la pantalla siguiente pulsa **"uploading an existing file"** (o usa **GitHub Desktop**).
4. Arrastra **todo el contenido de dentro de esta carpeta `gold-burguer`** y pulsa **Commit changes**.

---

## Paso 2 · Crear la web y la base de datos en Vercel

1. Entra en [vercel.com](https://vercel.com) e inicia sesión con tu cuenta de **GitHub**.
2. Pulsa **Add New... → Project** y elige tu repositorio `gold-burguer`.
3. Añade la base de datos gratuita en la pestaña **Storage**:
   * Pulsa **Storage → Create Database → Neon (Serverless Postgres)** (plan gratuito).
   * Conéctala al proyecto: Vercel rellenará automáticamente `DATABASE_URL` y `DATABASE_URL_UNPOOLED`.
4. Ve a **Settings → Environment Variables** y añade tu clave secreta de administrador:
   * **Name:** `ADMIN_PIN`
   * **Value:** escribe aquí una contraseña privada fuerte (la usarás para el **Panel Esmeralda**; no uses `"corona"`).
   * Guarda la variable.
5. Ve a **Deployments** y pulsa **Redeploy** (o **Deploy** si estabas en el primer despliegue).

---

## Paso 3 · Ponerte el rango «Esmeralda» a ti mismo

1. Entra en tu web ya publicada (el enlace `.vercel.app`).
2. Pulsa **Entrar → Crear cuenta** y créate tu propia cuenta de usuario (por ejemplo, nombre visible `Pablo`).
3. Baja al pie de página (o abre tu perfil arriba a la derecha) y pulsa **Panel Esmeralda (Admin)**.
4. Introduce el `ADMIN_PIN` que pusiste en Vercel, busca tu cuenta y pulsa **Dar Esmeralda**.
5. ¡Listo! A partir de ese momento tu nombre lucirá la insignia **Esmeralda** en tu perfil y en todas tus reseñas, y podrás dársela (o quitarla) a cualquier usuario que se registre.

---

## Notas útiles para el futuro

* **Endurecer los rangos (Bronce → Diamante):** cuando haya más gente valorando y quieras subir los requisitos actuales (10 / 20 / 30 / 40 / 50), solo hay que cambiar esos 5 números en `src/lib/ranks.ts`.
* **«La Burguer del Año»:** durante el año en curso la clasificación es provisional; al llegar el 1 de enero (hora de España), el 1.er puesto del año recién terminado recibe automáticamente y **para siempre** su condecoración en el perfil y en la lista.
* **Dominio propio (opcional):** si compras un dominio (p. ej. `goldburguer.es`), conéctalo en **Settings → Domains** en Vercel y añade la variable `NEXT_PUBLIC_SITE_URL="https://tudominio.es"`.
