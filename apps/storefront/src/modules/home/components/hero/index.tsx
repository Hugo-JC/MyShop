import { ThemeSettings } from "@lib/theme-engine/contracts"
import { OBSIDIAN_NOIR_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/obsidian-noir"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SmartImage from "@modules/common/components/smart-image"
import { ArrowRight } from "lucide-react"

type HeroProps = {
  hero?: ThemeSettings["hero"]
  storeName?: string
}

const Hero = ({
  hero = OBSIDIAN_NOIR_DEFAULT_SETTINGS.hero,
  storeName = OBSIDIAN_NOIR_DEFAULT_SETTINGS.brand.store_name,
}: HeroProps) => {
  if (hero.layout_variant === "ribbon_card") {
    return (
      <section
        data-testid="mindshop-hero-ribbon"
        className="w-full bg-[var(--ms-bg-canvas)] pt-2 pb-4"
      >
        <div className="content-container">
          <div className="relative overflow-hidden rounded-[24px] min-h-[400px] sm:min-h-[460px] lg:min-h-[510px] bg-white flex items-center justify-center">
            <SmartImage
              src={hero.image_url || "/images/hero_sky_blue_wave.jpg"}
              alt={`${storeName} — ${hero.headline}`}
              priority
              fill
              sizes="(max-width: 1280px) 100vw, 1280px"
              quality={85}
              className="object-cover object-center"
            />
            <div className="relative z-10 px-6 py-12 flex flex-col items-center text-center max-w-xl mx-auto gap-5">
              <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-bold tracking-tight leading-[1.08] text-[var(--ms-accent)] text-balance">
                {hero.headline}
              </h1>
              <LocalizedClientLink
                href={hero.cta_href || "/mystore"}
                data-testid="hero-cta-button"
                className="mt-1 inline-flex items-center justify-center rounded-full bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] px-7 py-2.5 text-xs sm:text-sm font-medium shadow-sm transition-colors duration-200"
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
        <div className="content-container grid grid-cols-1 small:grid-cols-12 gap-8 small:gap-12 items-center py-12 small:py-16">
          <div className="small:col-span-6 flex flex-col items-start gap-5 max-w-xl">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ms-accent)]">
              {hero.eyebrow}
            </span>
            <h1 className="text-3xl small:text-5xl font-semibold tracking-tight leading-[1.08] text-[var(--ms-fg-primary)] text-balance">
              {hero.headline}
            </h1>
            <p className="text-base small:text-lg leading-relaxed text-[var(--ms-fg-muted)]">
              {hero.subheadline}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <LocalizedClientLink
                href={hero.cta_href || "/mystore"}
                data-testid="hero-cta-button"
                className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-colors duration-200 shadow-sm"
              >
                {hero.cta_label}
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/mystore"
                className="text-sm font-medium text-[var(--ms-fg-primary)] hover:text-[var(--ms-accent)] underline underline-offset-4 transition-colors"
              >
                Ver novidades
              </LocalizedClientLink>
            </div>
          </div>

          <div className="small:col-span-6 relative aspect-[16/10] overflow-hidden rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)]">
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
      className="relative w-full min-h-[480px] sm:min-h-[560px] lg:min-h-[620px] overflow-hidden bg-[#000000] text-white"
    >
      <SmartImage
        src={hero.image_url || "/images/hero_myshop_abstract_cartoon.jpg"}
        alt={`${storeName} — ${hero.headline}`}
        priority
        fill
        sizes="100vw"
        quality={85}
        className="object-cover object-right md:object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/70 to-[#09090B]/15 sm:via-[#09090B]/55 sm:to-transparent"
      />

      <div className="relative z-10 content-container min-h-[480px] sm:min-h-[560px] lg:min-h-[620px] flex flex-col justify-center py-16 sm:py-20">
        <div className="max-w-xl flex flex-col items-start gap-5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-300">
            {hero.eyebrow}
          </span>
          <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.06] text-white text-balance">
            {hero.headline}
          </h1>
          <p className="text-sm sm:text-base lg:text-lg leading-relaxed text-zinc-300 max-w-lg">
            {hero.subheadline}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3.5">
            <LocalizedClientLink
              href={hero.cta_href || "/mystore"}
              data-testid="hero-cta-button"
              className="inline-flex items-center gap-2 justify-center px-6 py-3 text-sm font-semibold rounded-[var(--ms-radius)] bg-white text-[#09090B] hover:bg-zinc-200 transition-colors duration-150 shadow-sm"
            >
              <span>{hero.cta_label}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/collections/everyday-basics"
              className="inline-flex items-center justify-center px-5 py-3 text-sm font-medium rounded-[var(--ms-radius)] border border-white/30 text-white hover:bg-white/10 transition-colors duration-150"
            >
              Essenciais
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
