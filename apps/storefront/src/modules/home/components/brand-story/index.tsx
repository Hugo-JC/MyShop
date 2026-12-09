import { ThemeSettings } from "@lib/theme-engine/contracts"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type BrandStoryProps = {
  editorial: ThemeSettings["editorial"]
  storeName: string
}

export default function BrandStory({ editorial, storeName }: BrandStoryProps) {
  return (
    <section
      data-testid="mindshop-brand-story"
      className="border-t border-[var(--ms-border-subtle)] bg-[var(--ms-bg-subtle)] py-16 small:py-24"
    >
      <div className="content-container grid grid-cols-1 small:grid-cols-12 gap-8 small:gap-12 items-center">
        <div className="small:col-span-6 overflow-hidden rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)]">
          <img
            src={editorial.image_url || "/images/story_mindshop_craft_1796807809700.jpg"}
            alt={editorial.title}
            referrerPolicy="no-referrer"
            className="w-full aspect-[4/3] object-cover object-center block"
          />
        </div>

        <div className="small:col-span-6 flex flex-col gap-5 max-w-xl">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ms-accent)]">
            Identidade {storeName}
          </span>
          <h2 className="text-2xl small:text-3xl font-semibold tracking-tight leading-tight text-[var(--ms-fg-primary)] text-balance">
            {editorial.title}
          </h2>
          <p className="text-base leading-relaxed text-[var(--ms-fg-muted)]">
            {editorial.body}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <LocalizedClientLink
              href="/store"
              className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-colors duration-200"
            >
              Ver Catalogo Completo
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/theme-studio"
              className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-accent)] transition-colors duration-200"
            >
              Configurar Tema no Estudio
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </section>
  )
}
