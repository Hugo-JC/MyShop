"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import React, { useCallback } from "react"
import { useTenantSlug } from "@lib/tenant-context"

/**
 * Use this component to create a Next.js `<Link />` that persists the current country code in the url,
 * without having to explicitly pass it as a prop, and prefetches routes eagerly for fast navigation.
 */
const LocalizedClientLink = ({
  children,
  href,
  prefetch = true,
  onMouseEnter,
  onTouchStart,
  ...props
}: {
  children?: React.ReactNode
  href: string
  className?: string
  prefetch?: boolean
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void
  onMouseEnter?: (e: React.MouseEvent<HTMLAnchorElement>) => void
  onTouchStart?: (e: React.TouchEvent<HTMLAnchorElement>) => void
  passHref?: true
  [x: string]: unknown
}) => {
  const { countryCode } = useParams<{ countryCode?: string }>()
  const router = useRouter()
  const tenantSlug = useTenantSlug()

  const normalizedHref = href.startsWith("/") ? href : `/${href}`
  const resolvedHref = href.startsWith("http")
    ? href
    : countryCode
      ? `/${tenantSlug}/${countryCode}${normalizedHref === "/" ? "" : normalizedHref}`
      : normalizedHref

  const handlePrefetch = useCallback(() => {
    if (!href.startsWith("http") && resolvedHref) {
      router.prefetch(resolvedHref)
    }
  }, [href, resolvedHref, router])

  return (
    <Link
      href={resolvedHref}
      prefetch={prefetch}
      onMouseEnter={(e) => {
        handlePrefetch()
        onMouseEnter?.(e)
      }}
      onTouchStart={(e) => {
        handlePrefetch()
        onTouchStart?.(e)
      }}
      {...props}
    >
      {children}
    </Link>
  )
}

export default LocalizedClientLink
