import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { ResolvedTenantTheme } from "@lib/theme-engine/contracts"
import { elementTextStyle } from "@lib/theme-engine/elements"
import { OBSIDIAN_NOIR_DEFAULT_SETTINGS } from "@lib/theme-engine/themes/obsidian-noir"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import MyShopLogo from "@modules/common/components/myshop-logo"
import { Text } from "@modules/common/components/ui"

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

  const topCategories = (productCategories || [])
    .filter((c) => !c.parent_category_id)
    .slice(0, 4)

  return (
    <footer
      data-testid="mindshop-footer"
      className="border-t text-[var(--ms-fg-muted)] w-full mt-auto"
      style={{
        backgroundColor: "var(--ms-footer-bg, var(--ms-bg-surface))",
        borderColor: "var(--ms-footer-border, var(--ms-border-subtle))",
      }}
    >
      <div className="content-container flex flex-col w-full">
        <div className="py-16 grid grid-cols-1 sm:grid-cols-2 small:grid-cols-12 gap-10">
          <div className="small:col-span-5 flex flex-col gap-3 max-w-xs">
            <LocalizedClientLink
              href="/"
              className="inline-flex items-center hover:opacity-85 transition-opacity w-fit"
            >
              <MyShopLogo
                storeName={storeName}
                logoUrl={settings.brand.logo_url}
                size="sm"
                nameStyle={elementTextStyle(settings.elements, "header.brand")}
              />
            </LocalizedClientLink>
            {settings.brand.tagline && (
              <p
                className="text-[13px] leading-relaxed text-[var(--ms-fg-muted)]"
                style={elementTextStyle(settings.elements, "footer.tagline")}
              >
                {settings.brand.tagline}
              </p>
            )}
          </div>

          <div className="small:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div className="flex flex-col gap-y-3">
              <span className="ms-eyebrow text-[11px] font-medium text-[var(--ms-fg-muted)]">
                Coleções
              </span>
              <ul className="grid grid-cols-1 gap-3 text-[13px] text-[var(--ms-fg-primary)]">
                {(collections || []).slice(0, 3).map((c) => (
                  <li key={c.id}>
                    <LocalizedClientLink
                      className="hover:opacity-70 transition-opacity"
                      href={`/collections/${c.handle}`}
                    >
                      {c.title}
                    </LocalizedClientLink>
                  </li>
                ))}
                <li>
                  <LocalizedClientLink
                    className="hover:opacity-70 transition-opacity"
                    href="/mystore"
                  >
                    Todo o catálogo
                  </LocalizedClientLink>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-y-3">
              <span className="ms-eyebrow text-[11px] font-medium text-[var(--ms-fg-muted)]">
                Categorias
              </span>
              <ul
                className="grid grid-cols-1 gap-3 text-[13px] text-[var(--ms-fg-primary)]"
                data-testid="footer-categories"
              >
                {topCategories.map((c) => (
                  <li key={c.id}>
                    <LocalizedClientLink
                      className="hover:opacity-70 transition-opacity"
                      href={`/categories/${c.handle}`}
                      data-testid="category-link"
                    >
                      {c.name}
                    </LocalizedClientLink>
                  </li>
                ))}
                <li>
                  <LocalizedClientLink
                    className="hover:opacity-70 transition-opacity"
                    href="/favoritos"
                  >
                    Favoritos
                  </LocalizedClientLink>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-y-3">
              <span className="ms-eyebrow text-[11px] font-medium text-[var(--ms-fg-muted)]">
                Políticas &amp; Studio
              </span>
              <ul className="grid grid-cols-1 gap-y-3 text-[13px] text-[var(--ms-fg-primary)]">
                <li>
                  <LocalizedClientLink
                    className="hover:opacity-70 transition-opacity"
                    href="/shipping"
                  >
                    Envios
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:opacity-70 transition-opacity"
                    href="/returns"
                  >
                    Devoluções
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:opacity-70 transition-opacity"
                    href="/privacy"
                  >
                    Privacidade
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:opacity-70 transition-opacity"
                    href="/terms"
                  >
                    Termos
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="font-semibold hover:opacity-70 transition-opacity"
                    href="/theme-studio"
                    data-testid="footer-studio-link"
                  >
                    Estúdio de Temas
                  </LocalizedClientLink>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col small:flex-row w-full py-6 border-t border-[var(--ms-border-subtle)]/70 justify-between items-center gap-3 text-xs text-[var(--ms-fg-muted)]">
          <Text
            className="text-xs text-[var(--ms-fg-muted)]"
            style={elementTextStyle(settings.elements, "footer.copyright")}
          >
            &copy; {new Date().getFullYear()} {copyrightOwner}. Todos os
            direitos reservados.
          </Text>

          {settings.footer.show_mindshop_signature && (
            <span
              data-testid="mindshop-signature"
              className="text-xs text-[var(--ms-fg-muted)]"
            >
              Powered by{" "}
              <span className="font-semibold text-[var(--ms-fg-primary)]">
                Mindshop
              </span>
            </span>
          )}
        </div>
      </div>
    </footer>
  )
}
