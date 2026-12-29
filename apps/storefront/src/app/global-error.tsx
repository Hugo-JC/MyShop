"use client"

import * as Sentry from "@sentry/nextjs"
import { useEffect } from "react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="pt">
      <body className="flex min-h-screen items-center justify-center bg-neutral-50 px-6 text-neutral-900">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold">Ocorreu um erro inesperado</h1>
          <p className="mt-2 text-sm text-neutral-600">
            O incidente foi registado automaticamente para análise. Tente novamente.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Tentar novamente
          </button>
        </div>
      </body>
    </html>
  )
}
