declare const __BASE__: string | undefined

const adminBasePath = (typeof __BASE__ === "string" ? __BASE__ : "/app/").replace(
  /\/?$/,
  "/"
)

/** Public logo served from `apps/backend/public` under the admin base path. */
export const ADMIN_LOGO_URL = `${adminBasePath}myshop-icon-dark.svg`

export const SidebarBrand = () => (
  <a
    className="myshop-sidebar-brand"
    href={adminBasePath}
    aria-label="MyShop — painel de administração"
  >
    <img
      className="myshop-sidebar-brand__mark"
      src={ADMIN_LOGO_URL}
      alt=""
      width={38}
      height={38}
    />
    <span className="myshop-sidebar-brand__word">MyShop</span>
  </a>
)
