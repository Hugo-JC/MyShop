import { ArrowRight } from "@medusajs/icons"
import type { ElementStyleMap, ThemeSettings } from "@lib/theme-engine/contracts"
import {
  elementButtonStyle,
  elementTextStyle,
} from "@lib/theme-engine/elements"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SmartImage from "@modules/common/components/smart-image"
import { Heading, Text } from "@modules/common/components/ui"

type BrandStoryProps = {
  editorial: ThemeSettings["editorial"]
  storeName: string
  themeId?: string
  eyebrow?: string
  ctaLabel?: string
  elements?: ElementStyleMap
}

export default function BrandStory({
  editorial,
  storeName,
  eyebrow,
  ctaLabel = "Explorar catálogo completo",
  elements,
}: BrandStoryProps) {
  const eyebrowText = eyebrow && eyebrow.trim().length > 0 ? eyebrow : `Sobre ${storeName}`
  const cta = elementButtonStyle(elements, "editorial.cta")

  return (
    <section
      data-testid="mindshop-brand-story"
      className="bg-[var(--ms-bg-canvas)]"
      style={{ paddingBlock: "var(--ms-section-y, 56px)" }}
    >
      <div className="content-container">
        <div className="grid grid-cols-1 items-center gap-8 rounded-[28px] border border-black/[0.04] bg-[var(--ms-bg-subtle)] p-6 sm:p-8 small:grid-cols-12 small:gap-12 small:p-10">
          <div className="group/story relative aspect-[4/3] overflow-hidden rounded-[20px] bg-black small:col-span-6">
            <SmartImage
              src={
                editorial.image_url || "/images/hero_myshop_abstract_cartoon.jpg"
              }
              alt={editorial.title}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-center transition-transform duration-700 ease-smooth group-hover/story:scale-[1.03]"
            />
          </div>

          <div className="flex max-w-xl flex-col gap-4 small:col-span-6">
            <span
              className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--ms-fg-muted)]"
              style={elementTextStyle(elements, "editorial.eyebrow")}
            >
              {eyebrowText}
            </span>
            <Heading
              level="h2"
              className="text-3xl font-semibold leading-[1.12] tracking-tight text-[var(--ms-fg-primary)] text-balance small:text-[36px]"
              style={elementTextStyle(elements, "editorial.title")}
            >
              {editorial.title}
            </Heading>
            <Text
              className="text-[15px] leading-relaxed text-[var(--ms-fg-muted)] sm:text-base"
              style={elementTextStyle(elements, "editorial.body")}
            >
              {editorial.body}
            </Text>
            <div className="pt-2">
              <LocalizedClientLink
                href="/mystore"
                className="group/cta inline-flex items-center gap-2 rounded-full bg-[var(--ms-accent)] px-5 py-2.5 text-sm font-medium text-[var(--ms-accent-fg)] shadow-sm transition-[background-color,transform] duration-200 hover:bg-[var(--ms-accent-hover)] active:scale-[0.98]"
                style={{
                  borderRadius: "var(--ms-button-radius, 9999px)",
                  ...cta,
                }}
              >
                <span>{ctaLabel}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover/cta:translate-x-1" />
              </LocalizedClientLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
