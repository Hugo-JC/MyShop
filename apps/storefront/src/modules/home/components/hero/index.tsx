import { ArrowRight } from "@medusajs/icons"
import type { ElementStyleMap, ThemeSettings } from "@lib/theme-engine/contracts"
import {
  elementAlignSelf,
  elementButtonStyle,
  elementTextStyle,
} from "@lib/theme-engine/elements"
import { OBSIDIAN_NOIR_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/obsidian-noir"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SmartImage from "@modules/common/components/smart-image"

type HeroProps = {
  hero?: ThemeSettings["hero"]
  storeName?: string
  elements?: ElementStyleMap
}

const Hero = ({
  hero = OBSIDIAN_NOIR_DEFAULT_SETTINGS.hero,
  storeName = OBSIDIAN_NOIR_DEFAULT_SETTINGS.brand.store_name,
  elements,
}: HeroProps) => {
  const eyebrow = elementTextStyle(elements, "hero.eyebrow")
  const headline = elementTextStyle(elements, "hero.headline")
  const subheadline = elementTextStyle(elements, "hero.subheadline")
  const cta = elementButtonStyle(elements, "hero.cta")
  const eyebrowAlign = elementAlignSelf(elements, "hero.eyebrow")
  const headlineAlign = elementAlignSelf(elements, "hero.headline")
  const subheadlineAlign = elementAlignSelf(elements, "hero.subheadline")
  const ctaAlign = elementAlignSelf(elements, "hero.cta")

  if (hero.layout_variant === "ribbon_card") {
    return (
      <section
        data-testid="mindshop-hero-ribbon"
        className="w-full bg-[var(--ms-bg-canvas)] pt-2 pb-4"
      >
        <div className="content-container">
          <div className="relative flex min-h-[400px] items-center justify-center overflow-hidden rounded-[24px] bg-white sm:min-h-[460px] lg:min-h-[510px]">
            <SmartImage
              src={hero.image_url || "/images/hero_sky_blue_wave.jpg"}
              alt={`${storeName} — ${hero.headline}`}
              priority
              fill
              sizes="(max-width: 1280px) 100vw, 1280px"
              quality={85}
              className="object-cover object-center"
            />
            <div className="relative z-10 mx-auto flex max-w-xl flex-col items-center gap-5 px-6 py-12 text-center">
              {hero.badge && (
                <span className="rounded-lg bg-white/90 px-3 py-1 text-xs font-medium text-[var(--ms-accent)] shadow-xs">
                  {hero.badge}
                </span>
              )}
              <h1
                className="text-4xl font-bold leading-[1.08] tracking-tight text-[var(--ms-accent)] text-balance sm:text-5xl lg:text-[52px]"
                style={headline}
              >
                {hero.headline}
              </h1>
              {hero.subheadline && (
                <p
                  className="text-sm leading-relaxed text-[var(--ms-fg-muted)]"
                  style={subheadline}
                >
                  {hero.subheadline}
                </p>
              )}
              <LocalizedClientLink
                href={hero.cta_href || "/mystore"}
                data-testid="hero-cta-button"
                className="mt-1 inline-flex items-center justify-center rounded-full bg-[var(--ms-accent)] px-7 py-2.5 text-xs font-medium text-[var(--ms-accent-fg)] shadow-sm transition-colors duration-200 hover:bg-[var(--ms-accent-hover)] sm:text-sm"
                style={{
                  borderRadius: "var(--ms-button-radius, 9999px)",
                  ...cta,
                }}
              >
                {hero.cta_label}
              </LocalizedClientLink>
            </div>
          </div>
        </div>
      </section>
    )
  }

  if (hero.layout_variant === "split_showcase") {
    return (
      <section
        data-testid="mindshop-hero-split"
        className="w-full border-b border-[var(--ms-border-subtle)] bg-[var(--ms-bg-canvas)]"
      >
        <div className="content-container grid grid-cols-1 items-center gap-8 py-12 small:grid-cols-12 small:gap-12 small:py-16">
          <div className="flex max-w-xl flex-col items-start gap-5 small:col-span-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ms-accent)]"
                style={{ ...eyebrow, alignSelf: eyebrowAlign }}
              >
                {hero.eyebrow}
              </span>
              {hero.badge && (
                <span className="rounded-lg bg-[var(--ms-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--ms-fg-primary)]">
                  {hero.badge}
                </span>
              )}
            </div>
            <h1
              className="text-3xl font-semibold leading-[1.08] tracking-tight text-[var(--ms-fg-primary)] text-balance small:text-5xl"
              style={{ ...headline, alignSelf: headlineAlign }}
            >
              {hero.headline}
            </h1>
            <p
              className="text-base leading-relaxed text-[var(--ms-fg-muted)] small:text-lg"
              style={{ ...subheadline, alignSelf: subheadlineAlign }}
            >
              {hero.subheadline}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <LocalizedClientLink
                href={hero.cta_href || "/mystore"}
                data-testid="hero-cta-button"
                className="inline-flex items-center justify-center rounded-[var(--ms-radius)] bg-[var(--ms-accent)] px-6 py-3 text-sm font-semibold text-[var(--ms-accent-fg)] shadow-sm transition-colors duration-200 hover:bg-[var(--ms-accent-hover)]"
                style={{
                  borderRadius: "var(--ms-button-radius, var(--ms-radius))",
                  ...cta,
                }}
              >
                {hero.cta_label}
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/mystore"
                className="text-sm font-medium text-[var(--ms-fg-primary)] underline underline-offset-4 transition-colors hover:text-[var(--ms-accent)]"
              >
                Ver novidades
              </LocalizedClientLink>
            </div>
          </div>

          <div className="relative aspect-[16/10] overflow-hidden rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] small:col-span-6">
            <SmartImage
              src={
                hero.image_url ||
                "/images/hero_slate_minimal_campaign_1796807809547.jpg"
              }
              alt={`${storeName} — ${hero.headline}`}
              priority
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              quality={85}
              className="object-cover object-center"
            />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      data-testid="mindshop-hero-full"
      className="w-full bg-[var(--ms-bg-canvas)] pb-2 pt-4 sm:pt-5"
    >
      <div className="content-container">
        <div className="relative flex min-h-[340px] w-full items-center overflow-hidden rounded-[28px] bg-[#09090B] text-white shadow-[0_24px_60px_-24px_rgba(9,9,11,0.38)] sm:min-h-[390px] lg:min-h-[420px]">
          <SmartImage
            src={hero.image_url || "/images/hero_myshop_abstract_cartoon.jpg"}
            alt={`${storeName} — ${hero.headline}`}
            priority
            fill
            sizes="(max-width: 1440px) 100vw, 1392px"
            quality={85}
            className="object-cover object-right md:object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#09090B]/90 via-[#09090B]/80 to-[#09090B]/60 sm:bg-gradient-to-r sm:from-[#09090B] sm:via-[#09090B]/75 sm:to-[#09090B]/15"
          />

          <div className="relative z-10 w-full px-7 py-12 sm:px-12 sm:py-14 lg:px-14">
            <div className="flex max-w-xl flex-col items-start gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-400"
                  style={eyebrow}
                >
                  {hero.eyebrow}
                </span>
                {hero.badge && (
                  <span
                    className="rounded-lg px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm"
                    style={{
                      backgroundColor:
                        "var(--ms-hero-dark-badge-bg, rgba(255, 255, 255, 0.14))",
                      color: "var(--ms-hero-dark-badge-fg, #FFFFFF)",
                      border:
                        "1px solid var(--ms-hero-dark-badge-border, rgba(255, 255, 255, 0.26))",
                    }}
                  >
                    {hero.badge}
                  </span>
                )}
              </div>
              <h1
                className="text-3xl font-semibold leading-[1.07] tracking-tight text-white text-balance sm:text-4xl lg:text-[48px]"
                style={{ ...headline, alignSelf: headlineAlign }}
              >
                {hero.headline}
              </h1>
              <p
                className="max-w-md text-sm leading-relaxed text-zinc-300 sm:text-base"
                style={{ ...subheadline, alignSelf: subheadlineAlign }}
              >
                {hero.subheadline}
              </p>
              <div
                className="flex flex-wrap items-center gap-4 pt-2"
                style={{ alignSelf: ctaAlign }}
              >
                <LocalizedClientLink
                  href={hero.cta_href || "/mystore"}
                  data-testid="hero-cta-button"
                  className="group/cta inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#09090B] shadow-sm transition-[background-color,transform] duration-200 hover:bg-zinc-100 active:scale-[0.98]"
                  style={{
                    borderRadius: "var(--ms-button-radius, 9999px)",
                    ...cta,
                  }}
                >
                  <span>{hero.cta_label}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover/cta:translate-x-1" />
                </LocalizedClientLink>
                <a
                  href="#featured-products"
                  className="inline-flex items-center px-2 py-2 text-sm font-medium text-zinc-300 underline-offset-4 transition-colors hover:text-white hover:underline"
                >
                  Ver destaques
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
