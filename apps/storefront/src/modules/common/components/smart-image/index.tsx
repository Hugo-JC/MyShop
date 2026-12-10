"use client"

import { clx } from "@modules/common/components/ui"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import Image, { ImageProps } from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"

type SmartImageProps = Omit<ImageProps, "onError" | "onLoad"> & {
  wrapperClassName?: string
  fallbackSize?: number
}

export default function SmartImage({
  src,
  alt,
  className,
  wrapperClassName,
  priority,
  loading,
  quality = 82,
  fallbackSize = 24,
  ...props
}: SmartImageProps) {
  const [loaded, setLoaded] = useState(Boolean(priority))
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  const srcKey = typeof src === "string" ? src : ""
  const failed = Boolean(srcKey && failedSrc === srcKey)

  const handleRef = useCallback((node: HTMLImageElement | null) => {
    imgRef.current = node
    if (node && node.complete && node.naturalWidth > 0) {
      setLoaded(true)
    }
  }, [])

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
          "w-full h-full flex items-center justify-center bg-[var(--ms-bg-subtle)] text-[var(--ms-fg-muted)]",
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
          className="absolute inset-0 ms-image-shimmer pointer-events-none"
        />
      )}
      <Image
        ref={handleRef}
        src={src}
        alt={alt}
        priority={priority}
        loading={priority ? "eager" : loading ?? "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        quality={quality}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(true)
          if (srcKey) {
            setFailedSrc(srcKey)
          }
        }}
        className={clx("opacity-100", className)}
        {...props}
      />
    </>
  )
}
