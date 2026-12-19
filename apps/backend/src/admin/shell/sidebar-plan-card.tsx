import { Crown } from "../components/icons"

const PRO_PRICE_LABEL = "2.500 Kz"
const PLAN_HREF = "/app/settings/payments"

/** Navigate inside the admin SPA without a full reload. */
function navigate(href: string) {
  window.history.pushState({}, "", href)
  window.dispatchEvent(new PopStateEvent("popstate"))
}

export const SidebarPlanCard = () => (
  <div className="myshop-plan-card" role="complementary" aria-label="Plano MyShop">
    <p className="myshop-plan-card__title">
      <Crown className="myshop-plan-card__icon" />
      <span>Está no plano Básico</span>
    </p>
    <button
      type="button"
      className="myshop-plan-card__cta"
      onClick={() => navigate(PLAN_HREF)}
    >
      Assinar o Pro por {PRO_PRICE_LABEL}
    </button>
  </div>
)
