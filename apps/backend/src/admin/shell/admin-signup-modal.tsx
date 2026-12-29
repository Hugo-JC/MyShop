import { useEffect, useMemo, useState, type FormEvent } from "react"
import { createPortal } from "react-dom"
import { Check, Eye, EyeOff, Loader, X } from "../components/icons"
import {
  evaluatePasswordRules,
  validateAdminSignupInput,
  type AdminSignupPayload,
} from "../../lib/admin-signup"
import { ADMIN_LOGO_URL } from "./sidebar-brand"

type AdminSignupModalProps = {
  open: boolean
  onClose: () => void
}

type FieldErrors = Partial<Record<keyof AdminSignupPayload, string>>

const INITIAL_FORM: AdminSignupPayload = {
  first_name: "",
  last_name: "",
  email: "",
  password: "",
  confirm_password: "",
}

/**
 * Full-screen account creation overlay mounted from LoginChrome so new
 * merchants can register directly on /app/login without adding clutter inside
 * the minimal login form card itself.
 */
export function AdminSignupModal({ open, onClose }: AdminSignupModalProps) {
  const [form, setForm] = useState<AdminSignupPayload>(INITIAL_FORM)
  const [touched, setTouched] = useState<Partial<Record<keyof AdminSignupPayload, boolean>>>({})
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [createdEmail, setCreatedEmail] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, submitting, onClose])

  useEffect(() => {
    if (!open) {
      setServerError(null)
      setFieldErrors({})
      setCreatedEmail(null)
    }
  }, [open])

  const passwordRules = useMemo(
    () => evaluatePasswordRules(form.password, form.confirm_password),
    [form.password, form.confirm_password]
  )

  const liveValidation = useMemo(() => validateAdminSignupInput(form), [form])

  const visibleError = (field: keyof AdminSignupPayload): string | undefined => {
    if (fieldErrors[field]) return fieldErrors[field]
    if (!touched[field] || liveValidation.ok) return undefined
    return liveValidation.fieldErrors[field]
  }

  const updateField = (field: keyof AdminSignupPayload, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setServerError(null)
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setServerError(null)
    setTouched({
      first_name: true,
      last_name: true,
      email: true,
      password: true,
      confirm_password: true,
    })

    const check = validateAdminSignupInput(form)
    if (!check.ok) {
      setFieldErrors(check.fieldErrors)
      return
    }

    setSubmitting(true)
    try {
      const registerRes = await fetch("/auth/myshop/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          first_name: check.normalized.first_name,
          last_name: check.normalized.last_name,
          email: check.normalized.email,
          password: check.normalized.password,
          confirm_password: form.confirm_password,
        }),
      })

      const registerData = (await registerRes.json().catch(() => ({}))) as {
        message?: string
        errors?: FieldErrors
      }

      if (!registerRes.ok) {
        if (registerData.errors) {
          setFieldErrors(registerData.errors)
        }
        setServerError(
          registerData.message ||
            "Não foi possível criar a conta. Verifica os dados e tenta novamente."
        )
        return
      }

      // Auto-sign into the newly created Medusa admin account.
      try {
        const authRes = await fetch("/auth/user/emailpass", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            email: check.normalized.email,
            password: check.normalized.password,
          }),
        })
        if (authRes.ok) {
          const authData = (await authRes.json().catch(() => ({}))) as {
            token?: string
          }
          if (authData.token) {
            const sessionRes = await fetch("/auth/session", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${authData.token}`,
              },
              credentials: "include",
            })
            if (sessionRes.ok) {
              try {
                window.sessionStorage.setItem("myshop:post-login", "1")
              } catch {
                // Ignore storage errors
              }
              window.location.assign("/app/selecionar-loja")
              return
            }
          }
        }
      } catch {
        // Fall through to clean manual sign-in confirmation below.
      }

      setCreatedEmail(check.normalized.email)
      setForm(INITIAL_FORM)
      setTouched({})
    } catch {
      setServerError("Falha de ligação ao servidor. Tenta novamente em instantes.")
    } finally {
      setSubmitting(false)
    }
  }

  if (!open || typeof document === "undefined") {
    return null
  }

  return createPortal(
    <div
      className="myshop-signup-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="myshop-signup-title"
    >
      <div className="myshop-signup-backdrop" onClick={() => !submitting && onClose()} />
      <div className="myshop-signup-stage">
        <div className="myshop-signup-topbar">
          <img
            src={ADMIN_LOGO_URL}
            alt=""
            width={34}
            height={34}
            className="myshop-signup-logo"
          />
          <button
            type="button"
            className="myshop-signup-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Voltar ao início de sessão"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="myshop-signup-heading">
          <h1 id="myshop-signup-title">Criar conta</h1>
          <p>Regista a tua conta de administração para criar e gerir lojas.</p>
        </div>

        <div className="myshop-signup-card">
          {createdEmail ? (
            <div className="myshop-signup-success">
              <div className="myshop-signup-success-icon" aria-hidden="true">
                <Check className="h-5 w-5" />
              </div>
              <h2>Conta criada com sucesso</h2>
              <p>
                A conta <strong>{createdEmail}</strong> foi registada. Já podes
                iniciar sessão para configurar a tua primeira loja.
              </p>
              <button
                type="button"
                className="myshop-signup-submit"
                onClick={onClose}
              >
                Iniciar sessão
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="myshop-signup-form">
              {serverError && (
                <div className="myshop-signup-alert" role="alert">
                  {serverError}
                </div>
              )}

              <div className="myshop-signup-grid">
                <div className="myshop-signup-field">
                  <label htmlFor="signup-first-name">Nome</label>
                  <input
                    id="signup-first-name"
                    name="first_name"
                    type="text"
                    autoComplete="given-name"
                    placeholder="Ex: Ana"
                    value={form.first_name}
                    aria-invalid={Boolean(visibleError("first_name"))}
                    onBlur={() => setTouched((p) => ({ ...p, first_name: true }))}
                    onChange={(e) => updateField("first_name", e.target.value)}
                  />
                  {visibleError("first_name") && (
                    <span className="myshop-signup-error">
                      {visibleError("first_name")}
                    </span>
                  )}
                </div>

                <div className="myshop-signup-field">
                  <label htmlFor="signup-last-name">Apelido</label>
                  <input
                    id="signup-last-name"
                    name="last_name"
                    type="text"
                    autoComplete="family-name"
                    placeholder="Ex: Silva"
                    value={form.last_name}
                    aria-invalid={Boolean(visibleError("last_name"))}
                    onBlur={() => setTouched((p) => ({ ...p, last_name: true }))}
                    onChange={(e) => updateField("last_name", e.target.value)}
                  />
                  {visibleError("last_name") && (
                    <span className="myshop-signup-error">
                      {visibleError("last_name")}
                    </span>
                  )}
                </div>
              </div>

              <div className="myshop-signup-field">
                <label htmlFor="signup-email">E-mail</label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nome@dominio.ao"
                  value={form.email}
                  aria-invalid={Boolean(visibleError("email"))}
                  onBlur={() => setTouched((p) => ({ ...p, email: true }))}
                  onChange={(e) => updateField("email", e.target.value)}
                />
                {visibleError("email") && (
                  <span className="myshop-signup-error">
                    {visibleError("email")}
                  </span>
                )}
              </div>

              <div className="myshop-signup-field">
                <label htmlFor="signup-password">Palavra-passe</label>
                <div className="myshop-signup-password-wrap">
                  <input
                    id="signup-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Mínimo de 8 caracteres"
                    value={form.password}
                    aria-invalid={Boolean(visibleError("password"))}
                    onBlur={() => setTouched((p) => ({ ...p, password: true }))}
                    onChange={(e) => updateField("password", e.target.value)}
                  />
                  <button
                    type="button"
                    className="myshop-signup-eye"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Ocultar palavra-passe"
                        : "Mostrar palavra-passe"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {visibleError("password") && (
                  <span className="myshop-signup-error">
                    {visibleError("password")}
                  </span>
                )}
              </div>

              <div className="myshop-signup-field">
                <label htmlFor="signup-confirm-password">
                  Confirmar palavra-passe
                </label>
                <div className="myshop-signup-password-wrap">
                  <input
                    id="signup-confirm-password"
                    name="confirm_password"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Repete a palavra-passe"
                    value={form.confirm_password}
                    aria-invalid={Boolean(visibleError("confirm_password"))}
                    onBlur={() =>
                      setTouched((p) => ({ ...p, confirm_password: true }))
                    }
                    onChange={(e) =>
                      updateField("confirm_password", e.target.value)
                    }
                  />
                  <button
                    type="button"
                    className="myshop-signup-eye"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={
                      showConfirm
                        ? "Ocultar confirmação"
                        : "Mostrar confirmação"
                    }
                  >
                    {showConfirm ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {visibleError("confirm_password") && (
                  <span className="myshop-signup-error">
                    {visibleError("confirm_password")}
                  </span>
                )}
              </div>

              <ul className="myshop-signup-rules" aria-label="Requisitos da palavra-passe">
                {passwordRules.map((rule) => (
                  <li
                    key={rule.id}
                    className={rule.passed ? "is-passed" : undefined}
                  >
                    <span className="myshop-signup-rule-icon" aria-hidden="true">
                      <Check className="h-3 w-3" />
                    </span>
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>

              <button
                type="submit"
                className="myshop-signup-submit"
                disabled={submitting}
              >
                {submitting ? (
                  <span className="myshop-signup-submit-inner">
                    <Loader className="h-4 w-4 animate-spin" />
                    A criar conta...
                  </span>
                ) : (
                  "Criar conta"
                )}
              </button>

              <p className="myshop-signup-switch">
                Já tens conta?{" "}
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                >
                  Iniciar sessão
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
