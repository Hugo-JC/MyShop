"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import Lenis from "lenis"
import { usePathname, useSearchParams } from "next/navigation"
import NProgress from "nprogress"
import React, { Suspense, useEffect, useRef, useState } from "react"
import { Toaster } from "sonner"

NProgress.configure({
  showSpinner: false,
  minimum: 0.14,
  trickleSpeed: 120,
})

function NavigationAndScrollController() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const lenisRef = useRef<Lenis | null>(null)
  const prevPathRef = useRef(pathname)
  // O estúdio de temas ocupa o ecrã inteiro e rola dentro do próprio painel.
  // Aí o scroll suave da loja só gastaria um ciclo de animação por frame.
  const isStudioRoute = Boolean(pathname?.includes("/theme-studio"))

  useEffect(() => {
    if (isStudioRoute) {
      return
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    if (prefersReducedMotion) {
      return
    }

    const lenis = new Lenis({
      lerp: 0.12,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.2,
      prevent: (node) => Boolean(node.closest("[data-lenis-prevent]")),
    })

    lenisRef.current = lenis
    let rafId = 0

    const raf = (time: number) => {
      lenis.raf(time)
      rafId = window.requestAnimationFrame(raf)
    }
    rafId = window.requestAnimationFrame(raf)

    return () => {
      window.cancelAnimationFrame(rafId)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [isStudioRoute])

  const progressFailSafeRef = useRef<number | null>(null)

  useEffect(() => {
    if (progressFailSafeRef.current !== null) {
      window.clearTimeout(progressFailSafeRef.current)
      progressFailSafeRef.current = null
    }
    NProgress.done()
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname
      if (lenisRef.current) {
        lenisRef.current.scrollTo(0, { immediate: true })
      }
    }
  }, [pathname, searchParams])

  useEffect(() => {
    const clearFailSafe = () => {
      if (progressFailSafeRef.current !== null) {
        window.clearTimeout(progressFailSafeRef.current)
        progressFailSafeRef.current = null
      }
    }

    const startProgressWithTimeout = () => {
      clearFailSafe()
      NProgress.start()
      progressFailSafeRef.current = window.setTimeout(() => {
        NProgress.done()
        progressFailSafeRef.current = null
      }, 7000)
    }

    const handlePageHide = () => {
      clearFailSafe()
      NProgress.done()
    }

    const handleDocumentClick = (event: MouseEvent) => {
      if (
        isStudioRoute ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }

      const target = event.target as HTMLElement | null
      if (!target) return

      // Never trigger navigation bar if click started inside an interactive overlay button
      if (target.closest("[data-no-progress], button")) {
        return
      }

      const anchor = target.closest("a[href]") as HTMLAnchorElement | null
      if (!anchor) return

      if (anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return
      }

      const href = anchor.getAttribute("href") || ""
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.origin)
        if (nextUrl.origin !== window.location.origin) {
          return
        }
        const currentUrl = new URL(window.location.href)
        if (
          nextUrl.pathname !== currentUrl.pathname ||
          nextUrl.search !== currentUrl.search
        ) {
          startProgressWithTimeout()
        }
      } catch {
        // ignore invalid URLs
      }
    }

    document.addEventListener("click", handleDocumentClick)
    window.addEventListener("pagehide", handlePageHide)
    return () => {
      clearFailSafe()
      NProgress.done()
      document.removeEventListener("click", handleDocumentClick)
      window.removeEventListener("pagehide", handlePageHide)
    }
  }, [isStudioRoute])

  return null
}

export default function AppProviders({
  children,
}: {
  children: React.ReactNode
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000,
            gcTime: 15 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      <Suspense fallback={null}>
        <NavigationAndScrollController />
      </Suspense>
      {children}
      <Toaster
        position="bottom-right"
        richColors
        closeButton
        toastOptions={{
          duration: 2800,
        }}
      />
    </QueryClientProvider>
  )
}
