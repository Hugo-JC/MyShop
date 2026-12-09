import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { ResolvedTenantTheme } from "@lib/theme-engine/contracts"
import { OBSIDIAN_NOIR_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/obsidian-noir"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import MyShopLogo from "@modules/common/components/myshop-logo"
import { Text, clx } from "@modules/common/components/ui"
import NewsletterForm from "@modules/layout/components/newsletter-form"

export default async function Footer({
  tenantTheme,
}: {
  tenantTheme?: ResolvedTenantTheme
}) {
  const [{ collections }, productCategories] = await Promise.all([
    listCollections({ fields: "id,handle,title" }),
    listCategories({
      fields:
        "id,name,handle,parent_category_id,category_children.id,category_children.name,category_children.handle",
    }),
  ])

  const settings = tenantTheme?.theme.settings ?? OBSIDIAN_NOIR_DEFAULT_SETTINGS
  const storeName =
    settings.brand.store_name || tenantTheme?.store.name || "MyShop"
  const copyrightOwner = settings.footer.copyright_owner || storeName

  return (
    <footer
      data-testid="mindshop-footer"
      className="border-t border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] text-[var(--ms-fg-muted)] w-full mt-auto"
    >
      <div className="content-container flex flex-col w-full">
        {/* Topo do rodape: Marca MyShop + Newsletter */}
        <div className="flex flex-col gap-y-6 small:flex-row small:items-center justify-between pt-14 pb-10 border-b border-[var(--ms-border-subtle)]/70">
          <div className="flex flex-col gap-2 max-w-sm">
            <LocalizedClientLink
              href="/"
              className="inline-flex items-center hover:opacity-85 transition-opacity w-fit"
            >
              <MyShopLogo
                storeName={storeName}
                logoUrl={settings.brand.logo_url}
                size="sm"
              />
            </LocalizedClientLink>
            {settings.brand.tagline && (
              <p className="text-xs leading-relaxed text-[var(--ms-fg-muted)]">
                {settings.brand.tagline}
              </p>
            )}
          </div>

          <NewsletterForm storeName={storeName} />
        </div>

        {/* Colunas de navegacao */}
        <div className="py-10 text-small-regular gap-8 md:gap-x-12 grid grid-cols-2 sm:grid-cols-4">
          {productCategories && productCategories.length > 0 && (
            <div className="flex flex-col gap-y-2.5">
              <span className="text-xs font-semibold text-[var(--ms-fg-primary)]">
                Categorias
              </span>
              <ul
                className="grid grid-cols-1 gap-2"
                data-testid="footer-categories"
              >
                {productCategories.slice(0, 6).map((c) => {
                  if (c.parent_category_id) {
                    return null
                  }

                  const children =
                    c.category_children?.map((child) => ({
                      name: child.name,
                      handle: child.handle,
                      id: child.id,
                    })) || null

                  return (
                    <li
                      className="flex flex-col gap-1.5 text-xs text-[var(--ms-fg-muted)]"
                      key={c.id}
                    >
                      <LocalizedClientLink
                        className={clx(
                          "hover:text-[var(--ms-fg-primary)] transition-colors",
                          children && "font-medium"
                        )}
                        href={`/categories/${c.handle}`}
                        data-testid="category-link"
                      >
                        {c.name}
                      </LocalizedClientLink>
                      {children && children.length > 0 && (
                        <ul className="grid grid-cols-1 ml-3 gap-1.5">
                          {children.map((child) => (
                            <li key={child.id}>
                              <LocalizedClientLink
                                className="hover:text-[var(--ms-fg-primary)] transition-colors"
                                href={`/categories/${child.handle}`}
                                data-testid="category-link"
                              >
                                {child.name}
                              </LocalizedClientLink>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {collections && collections.length > 0 && (
            <div className="flex flex-col gap-y-2.5">
              <span className="text-xs font-semibold text-[var(--ms-fg-primary)]">
                Colecoes
              </span>
              <ul className="grid grid-cols-1 gap-2 text-xs text-[var(--ms-fg-muted)]">
                {collections.slice(0, 6).map((c) => (
                  <li key={c.id}>
                    <LocalizedClientLink
                      className="hover:text-[var(--ms-fg-primary)] transition-colors"
                      href={`/collections/${c.handle}`}
                    >
                      {c.title}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-col gap-y-2.5">
            <span className="text-xs font-semibold text-[var(--ms-fg-primary)]">
              Atendimento
            </span>
            <ul className="grid grid-cols-1 gap-y-2 text-xs text-[var(--ms-fg-muted)]">
              <li>
                <LocalizedClientLink
                  className="hover:text-[var(--ms-fg-primary)] transition-colors"
                  href="/shipping"
                >
                  Envios e prazos
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="hover:text-[var(--ms-fg-primary)] transition-colors"
                  href="/returns"
                >
                  Trocas e devolucoes
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="hover:text-[var(--ms-fg-primary)] transition-colors"
                  href="/contact"
                >
                  Contacto
                </LocalizedClientLink>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-y-2.5">
            <span className="text-xs font-semibold text-[var(--ms-fg-primary)]">
              Plataforma
            </span>
            <ul className="grid grid-cols-1 gap-y-2 text-xs text-[var(--ms-fg-muted)]">
              <li>
                <LocalizedClientLink
                  className="font-medium text-[var(--ms-fg-primary)] hover:underline"
                  href="/theme-studio"
                  data-testid="footer-studio-link"
                >
                  Estudio de Temas (Preview)
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="hover:text-[var(--ms-fg-primary)] transition-colors"
                  href="/?tenant=myshop"
                >
                  MyShop (Obsidian Noir)
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="hover:text-[var(--ms-fg-primary)] transition-colors"
                  href="/?tenant=aurora-cove"
                >
                  Aurora Cove (Sky Blue)
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="hover:text-[var(--ms-fg-primary)] transition-colors"
                  href="/?tenant=atelier-nord"
                >
                  Atelier Nord (Slate)
                </LocalizedClientLink>
              </li>
            </ul>
          </div>
        </div>

        {/* Barra inferior com copyright, politica e assinatura Mindshop obrigatoria */}
        <div className="flex flex-col small:flex-row w-full py-6 border-t border-[var(--ms-border-subtle)]/70 justify-between items-center gap-3 text-xs text-[var(--ms-fg-muted)]">
          <div className="flex flex-wrap items-center gap-3">
            <Text className="text-xs text-[var(--ms-fg-muted)]">
              &copy; {new Date().getFullYear()} {copyrightOwner}. Todos os
              direitos reservados.
            </Text>
            {settings.footer.show_mindshop_signature && (
              <span
                data-testid="mindshop-signature"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ms-fg-primary)]"
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--ms-accent)]"
                />
                <span>Powered by Mindshop</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-5 text-xs text-[var(--ms-fg-muted)]">
            <LocalizedClientLink
              href="/privacy"
              className="hover:text-[var(--ms-fg-primary)] transition-colors"
            >
              Privacidade
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/terms"
              className="hover:text-[var(--ms-fg-primary)] transition-colors"
            >
              Termos de servico
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </footer>
  )
}
