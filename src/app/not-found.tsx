import Image from 'next/image'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center bg-background text-foreground px-4 text-center">
      <Image
        src="/logo-mark.jpg"
        alt="Logo Gold Burguer"
        width={72}
        height={72}
        className="size-18 rounded-2xl object-cover shadow-md ring-1 ring-primary/50 mb-4"
      />
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">
        Error 404
      </p>
      <h1 className="mt-1 text-2xl font-bold bm-gold-text">
        Esta página no existe
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        El enlace que has abierto no apunta a ninguna sección de Gold Burguer.
      </p>
      <Button asChild className="mt-6">
        <Link href="/">Volver al mapa de hamburgueserías</Link>
      </Button>
    </main>
  )
}
