import { ThemeSettings } from "@lib/theme-engine/contracts"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SmartImage from "@modules/common/components/smart-image"

type BrandStoryProps = {
  editorial: ThemeSettings["editorial"]
  storeName: string
  themeId?: string
}

export default function BrandStory({
  editorial,
  storeName,
  themeId,
}: BrandStoryProps) {
  const isNoir = themeId === "obsidian-noir"

  return (
    <section
      data-testid="mindshop-brand-story"
      className={
        isNoir
          ? "bg-[#09090B] text-white py-16 small:py-24"
          : "border-t border-[var(--ms-border-subtle)] bg-[var(--ms-bg-subtle)] py-16 small:py-24"
      }
    >
      <div className="content-container grid grid-cols-1 small:grid-cols-12 gap-8 small:gap-12 items-center">
        <div
          className={
            isNoir
              ? "small:col-span-6 relative aspect-[4/3] overflow-hidden rounded-[var(--ms-radius)] border border-zinc-800 bg-black"
              : "small:col-span-6 relative aspect-[4/3] overflow-hidden rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)]"
          }
        >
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
          <span
            className={
              isNoir
                ? "text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400"
                : "text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ms-accent)]"
            }
          >
            Identidade {storeName}
          </span>
          <h2
            className={
              isNoir
                ? "text-2xl small:text-4xl font-bold tracking-tight leading-tight text-white text-balance"
                : "text-2xl small:text-3xl font-semibold tracking-tight leading-tight text-[var(--ms-fg-primary)] text-balance"
            }
          >
            {editorial.title}
          </h2>
          <p
            className={
              isNoir
                ? "text-base leading-relaxed text-zinc-300"
                : "text-base leading-relaxed text-[var(--ms-fg-muted)]"
            }
          >
            {editorial.body}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3.5">
            <LocalizedClientLink
              href="/mystore"
              className={
                isNoir
                  ? "inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-[var(--ms-radius)] bg-white text-[#09090B] hover:bg-zinc-200 transition-colors duration-200"
                  : "inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-[var(--ms-radius)] bg-[var(--ms-accent)] text-[var(--ms-accent-fg)] hover:bg-[var(--ms-accent-hover)] transition-colors duration-200"
              }
            >
              Ver Catalogo Completo
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/theme-studio"
              className={
                isNoir
                  ? "inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium rounded-[var(--ms-radius)] border border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-white transition-colors duration-200"
                  : "inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium rounded-[var(--ms-radius)] border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-primary)] hover:border-[var(--ms-accent)] transition-colors duration-200"
              }
            >
              Testar Temas (Preview)
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </section>
  )
}
