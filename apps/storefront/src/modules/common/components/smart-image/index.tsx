"use client"

import { resolveMediaUrl } from "@lib/util/product-card-helpers"
import { clx } from "@modules/common/components/ui"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import { useEffect, useRef, useState, type CSSProperties } from "react"

type SmartImageProps = {
  src?: string | null
  alt: string
  className?: string
  wrapperClassName?: string
  priority?: boolean
  loading?: "eager" | "lazy"
  quality?: number
  sizes?: string
  fill?: boolean
  width?: number
  height?: number
  fallbackSize?: number
  style?: CSSProperties
  draggable?: boolean
  "data-testid"?: string
  referrerPolicy?: React.HTMLAttributeReferrerPolicy
}

/**
 * Native image element: the storefront runs without Next's image optimizer, so
 * `next/image` requests (`/_next/image`) 404 in this app and leave broken cards.
 * Keeping the familiar props (`fill`, `priority`, `quality`, `sizes`) lets the
 * existing call sites switch over without visual regressions.
 */
export default function SmartImage({
  src,
  alt,
  className,
  wrapperClassName,
  priority,
  loading,
  quality: _quality,
  sizes: _sizes,
  fill,
  width,
  height,
  fallbackSize = 24,
  style,
  draggable,
  referrerPolicy = "no-referrer",
  ...rest
}: SmartImageProps) {
  const [loaded, setLoaded] = useState(Boolean(priority))
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  const srcKey = resolveMediaUrl(src) ?? ""
  const failed = Boolean(srcKey && failedSrc === srcKey)

  useEffect(() => {
    const node = imgRef.current
    if (node && node.complete && node.naturalWidth > 0) {
      setLoaded(true)
    }
  }, [srcKey])

  if (!src || failed) {
    return (
      <div
        className={clx(
          "flex h-full w-full items-center justify-center bg-[var(--ms-bg-subtle)] text-[var(--ms-fg-muted)]",
          wrapperClassName
        )}
      >
        <PlaceholderImage size={fallbackSize} />
      </div>
    )
  }

  return (
    <>
      {!loaded && !priority && (
        <div
          aria-hidden="true"
          className="ms-image-shimmer pointer-events-none absolute inset-0"
        />
      )}
      <img
        ref={imgRef}
        src={srcKey}
        alt={alt}
        loading={priority ? "eager" : loading ?? "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        draggable={draggable}
        referrerPolicy={referrerPolicy}
        width={fill ? undefined : width}
        height={fill ? undefined : height}
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(true)
          if (srcKey) {
            setFailedSrc(srcKey)
          }
        }}
        style={{
          ...(fill
            ? {
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
              }
            : undefined),
          ...style,
        }}
        className={clx(
          "opacity-100 transition-opacity duration-300",
          !loaded && "opacity-0",
          className
        )}
        {...rest}
      />
    </>
  )
}
