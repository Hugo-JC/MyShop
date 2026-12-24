"use client"

import type { ThemeSettings } from "@lib/theme-engine/contracts"
import {
  buildThemeCssVars,
  PRODUCT_SAMPLES,
} from "@modules/theme-studio/lib/theme-presets"
import { thumbnailAssetSrc } from "@modules/theme-studio/lib/thumbnail-assets"
import { Search, ShoppingBag } from "lucide-react"
import React from "react"

function ThemeThumbnail({
  settings,
  className = "",
}: {
  settings: ThemeSettings
  className?: string
}) {
  const { tokens, brand, announcement, header, hero } = settings
  const style = buildThemeCssVars(tokens) as React.CSSProperties
  const heroImageSrc = hero.image_url
    ? thumbnailAssetSrc(hero.image_url)
    : ""
  const displayFont = "var(--shop-font-display)"
  const fullBleed = hero.layout_variant === "full_bleed"
  const ribbon = hero.layout_variant === "ribbon_card"

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative flex h-full w-full select-none flex-col overflow-hidden bg-[var(--shop-bg)] text-[var(--shop-fg)] [content-visibility:auto] ${className}`}
      style={style}
      data-testid="theme-thumbnail"
    >
      {announcement.enabled && (
        <div className="flex h-3.5 shrink-0 items-center justify-center gap-1 bg-[var(--shop-announcement-bg)] px-2 text-[4.5px] font-semibold uppercase tracking-[0.14em] text-[var(--shop-announcement-fg)]">
          {announcement.badge && (
            <span className="rounded-full bg-black/10 px-1 py-px text-[4px]">
              {announcement.badge}
            </span>
          )}
          <span className="truncate">{announcement.text}</span>
        </div>
      )}

      <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--shop-border)] bg-[var(--shop-surface)] px-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="flex h-3.5 w-3.5 shrink-0 items-center justify-center text-[4.5px] font-bold"
            style={{
              background: "var(--shop-accent)",
              color: "var(--shop-accent-fg)",
              borderRadius: "var(--shop-radius)",
            }}
          >
            {brand.store_name.slice(0, 1).toUpperCase()}
          </span>
          <span
            className="truncate text-[7px] font-semibold tracking-[-0.02em]"
            style={{ fontFamily: displayFont }}
          >
            {brand.store_name}
          </span>
        </div>
        <div className="hidden items-center gap-2 text-[5px] font-medium text-[var(--shop-muted)] sm:flex">
          {header.nav_links.slice(0, 3).map((link, idx) => (
            <span key={`${link.label}-${idx}`}>{link.label}</span>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          {header.show_search && <Search className="h-2 w-2" strokeWidth={2.2} />}
          <ShoppingBag className="h-2 w-2" strokeWidth={2.2} />
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        {fullBleed && (
          <div className="relative flex h-full items-center justify-center overflow-hidden">
            {heroImageSrc ? (
              <img
                src={heroImageSrc}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div
                className="absolute inset-0"
                style={{ background: "var(--shop-accent-soft)" }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/[0.35] to-black/60" />
            <div className="relative z-10 flex max-w-[78%] flex-col items-center gap-1 text-center">
              <span className="text-[4px] font-medium uppercase tracking-[0.16em] text-white/75">
                {hero.eyebrow}
              </span>
              <span
                className="text-[12px] font-semibold leading-[1.02] tracking-[-0.035em] text-white"
                style={{ fontFamily: displayFont }}
              >
                {hero.headline}
              </span>
              <span className="mt-0.5 rounded-full border border-white/60 bg-white/10 px-2 py-0.5 text-[4.5px] font-semibold text-white">
                {hero.cta_label}
              </span>
            </div>
          </div>
        )}

        {ribbon && (
          <div className="flex h-full flex-col p-2.5">
            <div
              className="relative min-h-0 flex-1 overflow-hidden"
              style={{
                borderRadius: "var(--shop-radius-lg)",
                background: "var(--shop-subtle)",
              }}
            >
              {heroImageSrc ? (
              <img
                src={heroImageSrc}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              ) : (
                <div
                  className="h-full w-full"
                  style={{ background: "var(--shop-accent-soft)" }}
                />
              )}
            </div>
            <div
              className="-mt-5 mx-2 flex flex-col items-start gap-0.5 border border-[var(--shop-border)] bg-[var(--shop-surface)] px-2.5 py-2 shadow-[0_4px_14px_-6px_rgba(15,23,42,0.25)]"
              style={{ borderRadius: "var(--shop-radius)" }}
            >
              <span
                className="text-[3.8px] font-semibold uppercase tracking-[0.15em]"
                style={{ color: "var(--shop-accent)" }}
              >
                {hero.eyebrow}
              </span>
              <span
                className="text-[9px] font-semibold leading-[1.05] tracking-[-0.025em]"
                style={{ fontFamily: displayFont }}
              >
                {hero.headline}
              </span>
              <span
                className="mt-0.5 px-1.5 py-0.5 text-[4px] font-semibold"
                style={{
                  background: "var(--shop-accent)",
                  color: "var(--shop-accent-fg)",
                  borderRadius: "var(--shop-radius)",
                }}
              >
                {hero.cta_label}
              </span>
            </div>
          </div>
        )}

        {!fullBleed && !ribbon && (
          <div className="grid h-full grid-cols-2 items-center gap-3 px-3.5 py-3">
            <div className="flex min-w-0 flex-col items-start gap-1">
              <span
                className="text-[4px] font-semibold uppercase tracking-[0.14em]"
                style={{ color: "var(--shop-accent)" }}
              >
                {hero.eyebrow}
              </span>
              <span
                className="text-[10.5px] font-semibold leading-[1.03] tracking-[-0.03em]"
                style={{ fontFamily: displayFont }}
              >
                {hero.headline}
              </span>
              <span
                className="mt-0.5 px-1.5 py-0.5 text-[4px] font-semibold"
                style={{
                  background: "var(--shop-accent)",
                  color: "var(--shop-accent-fg)",
                  borderRadius: "var(--shop-radius)",
                }}
              >
                {hero.cta_label}
              </span>
            </div>
            <div
              className="h-[82%] overflow-hidden"
              style={{
                borderRadius: "var(--shop-radius-lg)",
                background: "var(--shop-subtle)",
              }}
            >
              {heroImageSrc ? (
              <img
                src={heroImageSrc}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              ) : null}
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 bg-[var(--shop-bg)] px-3 pb-3 pt-2">
        <div className="mb-1.5 flex items-center justify-between">
          <span
            className="text-[6.5px] font-semibold tracking-[-0.02em]"
            style={{ fontFamily: displayFont }}
          >
            Produtos
          </span>
          <span className="text-[4.5px] font-medium text-[var(--shop-muted)]">
            Ver todos
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {PRODUCT_SAMPLES.slice(0, 3).map((product) => (
            <div key={product.id} className="min-w-0">
              <div
                className="aspect-square overflow-hidden p-1"
                style={{
                  borderRadius: "calc(var(--shop-radius) * 0.8)",
                  background: "#F2F2EF",
                }}
              >
                <img
                  src={thumbnailAssetSrc(product.image)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  width={256}
                  height={320}
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="mt-1 truncate text-[4.5px] font-medium">
                {product.title}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default React.memo(ThemeThumbnail)
