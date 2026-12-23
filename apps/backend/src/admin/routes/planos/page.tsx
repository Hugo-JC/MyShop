import { useState } from "react"
import { createPortal } from "react-dom"
import { useQuery } from "@tanstack/react-query"
import { toast } from "@medusajs/ui"
import coinImage from "../../assets/images/hobby-coin.png"
import {
  Check,
  ChevronDown,
  Code,
  HelpCircle,
  LogOut,
  PlusCircle,
} from "../../components/icons"
import {
  initialsFromName,
  navigateAdmin,
  readActiveStoreId,
} from "../../lib/active-store"
import { sdk } from "../../lib/client"
import { STOREFRONT_BASE_URL } from "../../lib/design-tokens"
import { ADMIN_LOGO_URL } from "../../shell/sidebar-brand"

const PLAN = {
  name: "Hobby",
  price: "2.500 Kz",
  originalPrice: "5.000 Kz",
  trialDays: 14,
  discount: "50%",
}

const COUNTRIES = [
  { code: "AO", label: "Angola" },
  { code: "PT", label: "Portugal" },
  { code: "ZA", label: "África do Sul" },
  { code: "NA", label: "Namíbia" },
]

const HELP_HREF = "https://docs.medusajs.com/user-guide"
const PLANS_HREF = `${STOREFRONT_BASE_URL.replace(/\/+$/, "")}/lndpage#planos`
const PRIVACY_HREF = `${STOREFRONT_BASE_URL.replace(/\/+$/, "")}/privacy`

type FormErrors = Partial<
  Record<"card" | "names" | "address", string>
>
type CheckoutStatus = "idle" | "processing" | "done"

function digitsOnly(value: string, max: number) {
  return value.replace(/\D/g, "").slice(0, max)
}

function formatCardNumber(value: string) {
  const digits = digitsOnly(value, 19)
  return digits.replace(/(.{4})/g, "$1 ").trim()
}

function formatExpiry(value: string) {
  const digits = digitsOnly(value, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
}

function signOut() {
  fetch("/auth/session", { method: "DELETE", credentials: "include" }).finally(() => {
    window.location.href = "/app/login"
  })
}

function usePlanAccount() {
  const activeStoreId = readActiveStoreId()
  const query = useQuery({
    queryKey: ["myshop-plan-account", activeStoreId || "default"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const [storesRes, me] = await Promise.all([
        sdk.client
          .fetch<{ stores?: Array<{ id?: string; name?: string }> }>(
            "/admin/mystore/stores"
          )
          .catch(() => null),
        sdk.client
          .fetch<{
            user?: {
              first_name?: string | null
              last_name?: string | null
              email?: string
            }
          }>("/admin/users/me")
          .catch(() => null),
      ])
      const stores = storesRes?.stores ?? []
      const active =
        stores.find((s) => s.id === activeStoreId) ?? stores[0] ?? null
      const fullName = [me?.user?.first_name, me?.user?.last_name]
        .filter(Boolean)
        .join(" ")
      return {
        storeName: active?.name || "A minha loja",
        userName: fullName || me?.user?.email?.split("@")[0] || "A minha conta",
        email: me?.user?.email ?? "",
      }
    },
  })
  return (
    query.data ?? { storeName: "A minha loja", userName: "A minha conta", email: "" }
  )
}

const PlanCheckoutPage = () => {
  const account = usePlanAccount()
  const [accountOpen, setAccountOpen] = useState(false)
  const [cardNumber, setCardNumber] = useState("")
  const [expiry, setExpiry] = useState("")
  const [cvv, setCvv] = useState("")
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [address, setAddress] = useState("")
  const [country, setCountry] = useState("AO")
  const [errors, setErrors] = useState<FormErrors>({})
  const [status, setStatus] = useState<CheckoutStatus>("idle")
  const [method, setMethod] = useState<"card" | "express">("card")

  const firstNameInitials = initialsFromName(account.userName)
  const busy = status === "processing"

  const validateCard = (): FormErrors => {
    const next: FormErrors = {}
    const cardDigits = cardNumber.replace(/\D/g, "")
    const expDigits = expiry.replace(/\D/g, "")
    const month = Number(expDigits.slice(0, 2))
    if (cardDigits.length < 13) {
      next.card = "Introduz um número de cartão válido."
    } else if (expDigits.length !== 4 || month < 1 || month > 12) {
      next.card = "A validade deve estar no formato MM/AA."
    } else if (!/^\d{3,4}$/.test(cvv)) {
      next.card = "O código CVV deve ter 3 ou 4 dígitos."
    }
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      next.names = "Introduz o teu nome e apelido."
    }
    if (address.trim().length < 4) {
      next.address = "Introduz o endereço de faturação."
    }
    return next
  }

  const completeCheckout = (usedMethod: "card" | "express") => {
    setMethod(usedMethod)
    setStatus("processing")
    window.setTimeout(() => {
      setStatus("done")
      toast.success(
        usedMethod === "express"
          ? "Pedido Multicaixa Express enviado para o teu telemóvel."
          : `Teste gratuito de ${PLAN.trialDays} dias iniciado.`
      )
    }, 900)
  }

  const handleCardSubmit = () => {
    const next = validateCard()
    setErrors(next)
    if (Object.keys(next).length > 0) {
      toast.error("Confirma os dados do cartão para continuares.")
      return
    }
    completeCheckout("card")
  }

  return createPortal(
    <div className="myshop-plan-page">
      <header className="myshop-plan-page__top">
        <a className="myshop-plan-page__brand" href={STOREFRONT_BASE_URL} aria-label="MyShop">
          <img src={ADMIN_LOGO_URL} alt="" width={34} height={34} />
          <span>MyShop</span>
        </a>

        <div className="myshop-plan-account">
          <button
            type="button"
            className="myshop-plan-account__trigger"
            aria-haspopup="menu"
            aria-expanded={accountOpen}
            aria-label="Conta e loja"
            onClick={() => setAccountOpen((open) => !open)}
          >
            {firstNameInitials}
          </button>
          {accountOpen && (
            <div className="myshop-plan-account__menu" role="menu" aria-label="Conta e loja">
              <button
                type="button"
                role="menuitem"
                className="myshop-plan-account__store"
                onClick={() => navigateAdmin("/app/settings/store")}
              >
                <span className="myshop-plan-account__avatar" aria-hidden="true">
                  {initialsFromName(account.storeName)}
                </span>
                <span className="myshop-plan-account__store-name">{account.storeName}</span>
                <Code width={16} height={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                role="menuitem"
                className="myshop-plan-account__item"
                onClick={() => navigateAdmin("/app/settings/stores?create=1")}
              >
                <PlusCircle width={18} height={18} aria-hidden="true" />
                Criar loja
              </button>
              <div className="myshop-plan-account__divider" role="separator" />
              <div className="myshop-plan-account__user">
                <span className="myshop-plan-account__avatar myshop-plan-account__avatar--green" aria-hidden="true">
                  {firstNameInitials}
                </span>
                <span className="myshop-plan-account__user-text">
                  <span className="myshop-plan-account__user-name">{account.userName}</span>
                  <span className="myshop-plan-account__user-email">{account.email}</span>
                </span>
              </div>
              <div className="myshop-plan-account__divider" role="separator" />
              <a
                role="menuitem"
                className="myshop-plan-account__item"
                href={HELP_HREF}
                target="_blank"
                rel="noreferrer"
                onClick={() => setAccountOpen(false)}
              >
                <HelpCircle width={18} height={18} aria-hidden="true" />
                Central de ajuda
              </a>
              <button
                type="button"
                role="menuitem"
                className="myshop-plan-account__item"
                onClick={signOut}
              >
                <LogOut width={18} height={18} aria-hidden="true" />
                Sair
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="myshop-plan-page__main">
        <section className="myshop-hobby-card" aria-label={`Plano ${PLAN.name}`}>
          <div className="myshop-hobby-card__promo">
            <img
              className="myshop-hobby-card__coin"
              src={coinImage}
              alt=""
              width={176}
              height={176}
            />
            <h1 className="myshop-hobby-card__title">
              Retome os negócios com o plano {PLAN.name}
            </h1>
            <p className="myshop-hobby-card__lede">
              {PLAN.trialDays} dias grátis, depois{" "}
              <s>{PLAN.originalPrice}</s>{" "}
              <strong>{PLAN.price}/mês</strong>.
            </p>
            <div className="myshop-hobby-card__pills">
              <span className="myshop-plan-pill">+ {PLAN.trialDays} dias grátis</span>
              <span className="myshop-plan-pill">−{PLAN.discount} no plano {PLAN.name}</span>
            </div>
            <a
              className="myshop-hobby-card__all"
              href={PLANS_HREF}
              target="_blank"
              rel="noreferrer"
            >
              Ver todos os planos
            </a>
          </div>

          <div className="myshop-plan-checkout">
            {status === "done" ? (
              <div className="myshop-plan-success" role="status">
                <span className="myshop-plan-success__icon" aria-hidden="true">
                  <Check width={26} height={26} />
                </span>
                <h2>Teste gratuito iniciado</h2>
                <p>
                  {method === "express"
                    ? "Confirmaste o pedido Multicaixa Express. "
                    : ""}
                  O plano {PLAN.name} está ativo durante {PLAN.trialDays} dias. Depois
                  pagas {PLAN.price}/mês — podes cancelar quando quiseres.
                </p>
                <button
                  type="button"
                  className="myshop-plan-submit"
                  onClick={() => navigateAdmin("/app/myshop-hub")}
                >
                  Ir para o painel
                </button>
                <button
                  type="button"
                  className="myshop-plan-link"
                  onClick={() => setStatus("idle")}
                >
                  Voltar aos planos
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="myshop-plan-express"
                  onClick={() => completeCheckout("express")}
                  disabled={busy}
                >
                  {busy && method === "express"
                    ? "A enviar pedido…"
                    : "Pagar com Multicaixa Express"}
                </button>

                <div className="myshop-plan-or" aria-hidden="true">
                  <span>ou</span>
                </div>

                <div className="myshop-pay-group">
                  <div className="myshop-pay-cell myshop-pay-cell--card">
                    <input
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="Número do cartão"
                      aria-label="Número do cartão"
                      aria-invalid={Boolean(errors.card)}
                      value={cardNumber}
                      onChange={(event) => setCardNumber(formatCardNumber(event.target.value))}
                    />
                    <span className="myshop-pay-brands" aria-hidden="true">
                      <i>VISA</i>
                      <i>MC</i>
                      <i>AMEX</i>
                    </span>
                  </div>
                  <div className="myshop-pay-split">
                    <input
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      placeholder="MM / AA"
                      aria-label="Validade do cartão (MM/AA)"
                      aria-invalid={Boolean(errors.card)}
                      value={expiry}
                      onChange={(event) => setExpiry(formatExpiry(event.target.value))}
                    />
                    <input
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      placeholder="CVV"
                      aria-label="Código de segurança (CVV)"
                      aria-invalid={Boolean(errors.card)}
                      value={cvv}
                      onChange={(event) => setCvv(digitsOnly(event.target.value, 4))}
                    />
                  </div>
                </div>
                {errors.card && (
                  <p className="myshop-pay-error" role="alert">
                    {errors.card}
                  </p>
                )}

                <div className="myshop-pay-split myshop-pay-split--boxed">
                  <input
                    autoComplete="given-name"
                    placeholder="Nome"
                    aria-label="Nome"
                    aria-invalid={Boolean(errors.names)}
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                  />
                  <input
                    autoComplete="family-name"
                    placeholder="Apelido"
                    aria-label="Apelido"
                    aria-invalid={Boolean(errors.names)}
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                  />
                </div>
                {errors.names && (
                  <p className="myshop-pay-error" role="alert">
                    {errors.names}
                  </p>
                )}

                <div className="myshop-pay-cell myshop-pay-cell--boxed">
                  <input
                    autoComplete="street-address"
                    placeholder="Endereço"
                    aria-label="Endereço"
                    aria-invalid={Boolean(errors.address)}
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                  />
                </div>
                {errors.address && (
                  <p className="myshop-pay-error" role="alert">
                    {errors.address}
                  </p>
                )}

                <div className="myshop-pay-cell myshop-pay-cell--boxed myshop-pay-select">
                  <label htmlFor="myshop-plan-country">País/região</label>
                  <select
                    id="myshop-plan-country"
                    value={country}
                    onChange={(event) => setCountry(event.target.value)}
                  >
                    {COUNTRIES.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown width={16} height={16} aria-hidden="true" />
                </div>

                <button
                  type="button"
                  className="myshop-plan-submit"
                  onClick={handleCardSubmit}
                  disabled={busy}
                >
                  {busy && method === "card"
                    ? "A processar pagamento…"
                    : `Assinar por ${PLAN.price}`}
                </button>

                <p className="myshop-plan-terms">
                  Ao assinar, concordas com a cobrança de {PLAN.price}/mês (
                  {PLAN.name}) após {PLAN.trialDays} dias grátis. Cancela quando
                  quiseres em Configurações.
                </p>
              </>
            )}
          </div>
        </section>

        <p className="myshop-plan-page__foot">
          As informações da loja ficam salvas por 2 anos.{" "}
          <a href={PRIVACY_HREF} target="_blank" rel="noreferrer">
            Saiba mais
          </a>
        </p>
      </main>
    </div>,
    document.body
  )
}

export default PlanCheckoutPage
