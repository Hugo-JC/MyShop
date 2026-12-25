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

  const cta_button =
    "group/cta inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium transition-[background-color,color,transform] duration-200 active:scale-[0.98]"

  if (hero.layout_variant === "ribbon_card") {
    return (
      <section
        data-testid="mindshop-hero-ribbon"
        className="w-full bg-[var(--ms-bg-canvas)]"
        style={{ paddingBlock: "var(--ms-hero-inset, 12px)" }}
      >
        <div className="content-container">
          <div
            className="relative flex items-center justify-center overflow-hidden bg-[var(--ms-media-bg)]"
            style={{
              minHeight: "var(--ms-hero-min-h, 480px)",
              borderRadius: "var(--ms-radius-lg, 24px)",
            }}
          >
            <SmartImage
              src={hero.image_url || "/images/hero_sky_blue_wave.jpg"}
              alt={`${storeName} — ${hero.headline}`}
              priority
              fill
              sizes="(max-width: 1280px) 100vw, 1280px"
              quality={85}
              className="object-cover object-center"
            />
            <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center gap-5 px-6 py-14 text-center">
              {hero.badge && (
                <span className="ms-eyebrow rounded-full bg-[var(--ms-bg-surface)] px-3.5 py-1 text-xs font-medium text-[var(--ms-fg-primary)]">
                  {hero.badge}
                </span>
              )}
              <h1
                className="ms-heading text-[40px] text-[var(--ms-fg-primary)] text-balance sm:text-[52px] lg:text-[60px]"
                style={{ ...headline, alignSelf: headlineAlign }}
              >
                {hero.headline}
              </h1>
              {hero.subheadline && (
                <p
                  className="max-w-lg text-[15px] leading-relaxed text-[var(--ms-fg-muted)] sm:text-base"
                  style={{ ...subheadline, alignSelf: subheadlineAlign }}
                >
                  {hero.subheadline}
                </p>
              )}
              <LocalizedClientLink
                href={hero.cta_href || "/mystore"}
                data-testid="hero-cta-button"
                className={`${cta_button} mt-2 bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)]`}
                style={{
                  borderRadius: "var(--ms-button-radius, 9999px)",
                  alignSelf: ctaAlign,
                  ...cta,
                }}
              >
                <span>{hero.cta_label}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover/cta:translate-x-0.5" />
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
        className="w-full bg-[var(--ms-bg-canvas)]"
      >
        <div className="content-container grid grid-cols-1 items-stretch gap-10 py-10 small:grid-cols-12 small:gap-16 small:py-16">
          <div className="flex flex-col justify-center gap-6 small:col-span-5">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="ms-eyebrow text-[11px] font-medium text-[var(--ms-fg-muted)]"
                style={{ ...eyebrow, alignSelf: eyebrowAlign }}
              >
                {hero.eyebrow}
              </span>
              {hero.badge && (
                <>
                  <span
                    aria-hidden="true"
                    className="h-px w-6 bg-[var(--ms-border-subtle)]"
                  />
                  <span className="ms-eyebrow text-[11px] font-medium text-[var(--ms-accent)]">
                    {hero.badge}
                  </span>
                </>
              )}
            </div>
            <h1
              className="ms-heading text-[40px] text-[var(--ms-fg-primary)] text-balance small:text-[58px]"
              style={{ ...headline, alignSelf: headlineAlign }}
            >
              {hero.headline}
            </h1>
            <p
              className="max-w-md text-base leading-relaxed text-[var(--ms-fg-muted)]"
              style={{ ...subheadline, alignSelf: subheadlineAlign }}
            >
              {hero.subheadline}
            </p>
            <div
              className="flex flex-wrap items-center gap-5 pt-2"
              style={{ alignSelf: ctaAlign }}
            >
              <LocalizedClientLink
                href={hero.cta_href || "/mystore"}
                data-testid="hero-cta-button"
                className={`${cta_button} bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)]`}
                style={{
                  borderRadius: "var(--ms-button-radius, var(--ms-radius))",
                  ...cta,
                }}
              >
                <span>{hero.cta_label}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover/cta:translate-x-0.5" />
              </LocalizedClientLink>
              <a
                href="#featured-products"
                className="text-sm font-medium text-[var(--ms-fg-primary)] underline decoration-[var(--ms-border-subtle)] underline-offset-[6px] transition-colors hover:decoration-[var(--ms-fg-primary)]"
              >
                Ver novidades
              </a>
            </div>
          </div>

          <div
            className="relative aspect-[4/5] overflow-hidden bg-[var(--ms-media-bg)] small:col-span-7 small:aspect-auto small:min-h-[560px]"
            style={{ borderRadius: "var(--ms-radius-lg, 4px)" }}
          >
            <SmartImage
              src={
                hero.image_url ||
                "/images/hero_slate_minimal_campaign_1796807809547.jpg"
              }
              alt={`${storeName} — ${hero.headline}`}
              priority
              fill
              sizes="(max-width: 1024px) 100vw, 60vw"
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
      className="w-full bg-[var(--ms-bg-canvas)]"
      style={{ padding: "var(--ms-hero-inset, 0px)" }}
    >
      <div
        className="relative flex w-full items-end overflow-hidden bg-[#111111] text-white"
        style={{
          minHeight: "var(--ms-hero-min-h, 560px)",
          borderRadius: "var(--ms-radius-lg, 0px)",
        }}
      >
        <SmartImage
          src={hero.image_url || "/images/hero_myshop_abstract_cartoon.jpg"}
          alt={`${storeName} — ${hero.headline}`}
          priority
          fill
          sizes="100vw"
          quality={85}
          className="object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-black/55 sm:bg-black/40" />

        <div className="content-container relative z-10 w-full pb-12 pt-24 sm:pb-16">
          <div className="flex max-w-2xl flex-col items-start gap-5">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="ms-eyebrow text-[11px] font-medium text-white/75"
                style={{ ...eyebrow, alignSelf: eyebrowAlign }}
              >
                {hero.eyebrow}
              </span>
              {hero.badge && (
                <span
                  className="ms-eyebrow px-2.5 py-1 text-[10.5px] font-medium"
                  style={{
                    borderRadius: "var(--ms-radius-sm, 0px)",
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
              className="ms-heading text-[40px] text-white text-balance sm:text-[56px] lg:text-[68px]"
              style={{ ...headline, alignSelf: headlineAlign }}
            >
              {hero.headline}
            </h1>
            <p
              className="max-w-md text-[15px] leading-relaxed text-white/80 sm:text-base"
              style={{ ...subheadline, alignSelf: subheadlineAlign }}
            >
              {hero.subheadline}
            </p>
            <div
              className="flex flex-wrap items-center gap-5 pt-2"
              style={{ alignSelf: ctaAlign }}
            >
              <LocalizedClientLink
                href={hero.cta_href || "/mystore"}
                data-testid="hero-cta-button"
                className={`${cta_button} bg-white text-[#0A0A0A] hover:bg-white/90`}
                style={{
                  borderRadius: "var(--ms-button-radius, 0px)",
                  ...cta,
                }}
              >
                <span>{hero.cta_label}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover/cta:translate-x-0.5" />
              </LocalizedClientLink>
              <a
                href="#featured-products"
                className="text-sm font-medium text-white/80 underline decoration-white/30 underline-offset-[6px] transition-colors hover:text-white hover:decoration-white"
              >
                Ver destaques
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
