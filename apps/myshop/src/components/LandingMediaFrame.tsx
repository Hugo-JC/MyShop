"use client"

import { BuildingStorefront } from "@medusajs/icons"
import React, { useState } from "react"

type LandingMediaFrameProps = {
  src: string
  alt: string
  aspectClass?: string
  className?: string
  imgClassName?: string
  roundedClass?: string
  caption?: string
}

/**
 * Moldura orgânica de imagem sem bordas rígidas.
 * Carregamento imediato (loading="eager") para garantir visualização contínua durante o scroll.
 */
export function LandingMediaFrame({
  src,
  alt,
  aspectClass = "aspect-[4/3]",
  className = "",
  imgClassName = "object-cover object-center",
  roundedClass = "rounded-3xl",
  caption,
}: LandingMediaFrameProps) {
  const [hasError, setHasError] = useState(false)

  return (
    <figure className={`flex flex-col gap-3 ${className}`}>
      <div
        className={`relative w-full overflow-hidden ${roundedClass} bg-[#EFECE8] shadow-[0_14px_40px_-14px_rgba(24,24,27,0.09)] ${aspectClass}`}
      >
        {!hasError ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="async"
            onError={() => setHasError(true)}
            className={`block h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${imgClassName}`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#F4F3F0] to-[#EAE7E1] p-6 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/90 text-[#4B5563] shadow-sm">
              <BuildingStorefront className="h-5 w-5" />
            </span>
            <p className="max-w-xs text-xs font-medium text-[#5A606D]">{alt}</p>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="text-xs text-[#6B7280] leading-relaxed px-1">
          {caption}
        </figcaption>
      )}
    </figure>
  )
}
