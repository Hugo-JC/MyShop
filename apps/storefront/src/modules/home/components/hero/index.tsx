import { ThemeSettings } from "@lib/theme-engine/contracts"
import { SKY_BLUE_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/sky-blue"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type HeroProps = {
  hero?: ThemeSettings["hero"]
  storeName?: string
}

const Hero = ({
  hero = SKY_BLUE_DEFAULT_SETTINGS.hero,
  storeName = SKY_BLUE_DEFAULT_SETTINGS.brand.store_name,
}: HeroProps) => {
  if (hero.layout_variant === "ribbon_card") {
    return (
      <section
        data-testid="mindshop-hero-ribbon"
        className="w-full bg-[var(--ms-bg-canvas)] pt-4 pb-2"
      >
        <div className="content-container">
          <div className="relative overflow-hidden rounded-[20px] sm:rounded-[24px] min-h-[360px] sm:min-h-[430px] lg:min-h-[470px] border border-[var(--ms-border-subtle)]/80 bg-[var(--ms-bg-surface)] flex items-center justify-center shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <img
              src={hero.image_url || "/images/hero_sky_blue_wave.jpg"}
              alt={`${storeName} — ${hero.headline}`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-white/50 via-white/30 to-transparent pointer-events-none"
            />
            <div className="relative z-10 px-6 py-12 flex flex-col items-center text-center max-w-2xl mx-auto gap-6">
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[var(--ms-accent)] text-balance">
                {hero.headline}
              </h1>
              <LocalizedClientLink
                href={hero.cta_href || "/store"}
                data-testid="hero-cta-button"
                className="inline-flex items-center justify-center rounded-full bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] px-7 py-2.5 text-sm font-semibold shadow-sm transition-colors duration-200"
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
                href={hero.cta_href || "/store"}
                data-testid="hero-cta-button"
                className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-colors duration-200 shadow-sm"
              >
                {hero.cta_label}
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/store"
                className="text-sm font-medium text-[var(--ms-fg-primary)] hover:text-[var(--ms-accent)] underline underline-offset-4 transition-colors"
              >
                Ver novidades
              </LocalizedClientLink>
            </div>
          </div>

          <div className="small:col-span-6 overflow-hidden rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)]">
            <img
              src={
                hero.image_url ||
                "/images/hero_slate_minimal_campaign_1796807809547.jpg"
              }
              alt={`${storeName} — ${hero.headline}`}
              referrerPolicy="no-referrer"
              className="w-full aspect-[16/10] object-cover object-center block"
            />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      data-testid="mindshop-hero-full"
      className="relative w-full min-h-[500px] small:min-h-[600px] lg:h-[74vh] max-h-[760px] overflow-hidden border-b border-[var(--ms-border-subtle)] bg-slate-900"
    >
      <img
        src={hero.image_url || "/images/hero_sky_blue_campaign_1796807809786.jpg"}
        alt={`${storeName} — ${hero.headline}`}
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-slate-950/15"
      />

      <div className="relative z-10 content-container h-full flex flex-col justify-end pb-12 pt-24 small:pb-16">
        <div className="max-w-2xl flex flex-col items-start gap-4">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-200">
            {hero.eyebrow}
          </span>
          <h1 className="text-3xl small:text-5xl font-semibold tracking-tight leading-[1.08] text-white text-balance">
            {hero.headline}
          </h1>
          <p className="text-base small:text-lg leading-relaxed text-slate-100/90 max-w-xl">
            {hero.subheadline}
          </p>
          <div className="pt-2">
            <LocalizedClientLink
              href={hero.cta_href || "/store"}
              data-testid="hero-cta-button"
              className="inline-flex items-center justify-center px-7 py-3.5 text-sm font-semibold rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-colors duration-200 shadow-md"
            >
              {hero.cta_label}
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
