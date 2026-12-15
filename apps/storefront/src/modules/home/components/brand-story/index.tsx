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
      className="bg-[var(--ms-bg-canvas)] py-12 small:py-16"
    >
      <div className="content-container">
        <div className="rounded-[28px] bg-[var(--ms-bg-subtle)] border border-black/[0.04] p-6 sm:p-8 small:p-10 grid grid-cols-1 small:grid-cols-12 gap-8 small:gap-12 items-center">
          <div className="group/story small:col-span-6 relative aspect-[4/3] overflow-hidden rounded-[20px] bg-black">
            <SmartImage
              src={
                editorial.image_url || "/images/hero_myshop_abstract_cartoon.jpg"
              }
              alt={editorial.title}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/story:scale-[1.03]"
            />
          </div>

          <div className="small:col-span-6 flex flex-col gap-4 max-w-xl">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--ms-fg-muted)]">
              Sobre {storeName}
            </span>
            <Heading
              level="h2"
              className="text-3xl small:text-[36px] font-semibold tracking-tight leading-[1.12] text-[var(--ms-fg-primary)] text-balance"
            >
              {editorial.title}
            </Heading>
            <Text className="text-[15px] sm:text-base leading-relaxed text-[var(--ms-fg-muted)]">
              {editorial.body}
            </Text>
            <div className="pt-2">
              <LocalizedClientLink
                href="/mystore"
                className="group/cta inline-flex items-center gap-2 rounded-full bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] px-5 py-2.5 text-sm font-medium transition-[background-color,transform] duration-200 active:scale-[0.98] shadow-sm"
              >
                <span>Explorar catalogo completo</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 ease-out group-hover/cta:translate-x-1" />
              </LocalizedClientLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
