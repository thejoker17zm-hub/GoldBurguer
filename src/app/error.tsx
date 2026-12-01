'use client'

import { RefreshCw } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Error inesperado en Gold Burguer:', error)
  }, [error])

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center bg-background text-foreground px-4 text-center">
      <h1 className="text-2xl font-bold bm-gold-text">
        Algo ha salido mal
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Ha ocurrido un fallo inesperado al cargar la página. Puedes intentarlo de
        nuevo sin perder tus datos.
      </p>
      <Button onClick={reset} className="mt-6">
        <RefreshCw className="size-4" />
        Reintentar
      </Button>
    </main>
  )
}
