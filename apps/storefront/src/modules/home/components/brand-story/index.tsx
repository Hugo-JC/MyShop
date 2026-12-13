import { ArrowRight } from "@medusajs/icons"
import { ThemeSettings } from "@lib/theme-engine/contracts"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SmartImage from "@modules/common/components/smart-image"
import { Heading, Text } from "@modules/common/components/ui"

type BrandStoryProps = {
  editorial: ThemeSettings["editorial"]
  storeName: string
  themeId?: string
}

export default function BrandStory({
  editorial,
  storeName,
}: BrandStoryProps) {
  return (
    <section
      data-testid="mindshop-brand-story"
      className="border-t border-[var(--ms-border-subtle)]/70 bg-[var(--ms-bg-surface)] py-16 small:py-24"
    >
      <div className="content-container grid grid-cols-1 small:grid-cols-12 gap-8 small:gap-12 items-center">
        <div className="small:col-span-6 relative aspect-[4/3] overflow-hidden rounded-2xl bg-black">
          <SmartImage
            src={
              editorial.image_url || "/images/hero_myshop_abstract_cartoon.jpg"
            }
            alt={editorial.title}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover object-center"
          />
        </div>

        <div className="small:col-span-6 flex flex-col gap-5 max-w-xl">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ms-fg-muted)]">
            Sobre {storeName}
          </span>
          <Heading
            level="h2"
            className="text-3xl small:text-[38px] font-bold tracking-tight leading-[1.12] text-[var(--ms-fg-primary)] text-balance"
          >
            {editorial.title}
          </Heading>
          <Text className="text-base leading-relaxed text-[var(--ms-fg-muted)]">
            {editorial.body}
          </Text>
          <div className="pt-2">
            <LocalizedClientLink
              href="/mystore"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ms-fg-primary)] hover:opacity-75 transition-opacity"
            >
              <span>Explorar catalogo completo</span>
              <ArrowRight className="w-4 h-4" />
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </section>
  )
}
