import { useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowRight, Lock, Store } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/context/auth-context"

export function LoginPage() {
  const navigate = useNavigate()
  const { login, enterSandbox } = useAuth()
  const [email, setEmail] = useState("admin@myshop.ao")
  const [password, setPassword] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      toast.error("Introduza o seu endereço de email.")
      return
    }
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      toast.success("Sessão iniciada com sucesso.")
      navigate("/", { replace: true })
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Não foi possível validar as credenciais."
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSandbox = () => {
    enterSandbox()
    toast.success("Modo Sandbox ativado com dados de demonstração em AOA.")
    navigate("/", { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#080D0E] px-4 py-10">
      <div className="w-full max-w-[410px] rounded-2xl border border-white/10 bg-surface p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rail-bg text-white">
            <Store className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div>
            <p className="text-[14px] font-bold tracking-tight text-fg-base">
              MyShop Admin
            </p>
            <p className="text-[11px] text-fg-muted">
              Painel de gestão comercial
            </p>
          </div>
        </div>

        <h1 className="text-[20px] font-semibold tracking-tight text-fg-base">
          Iniciar sessão
        </h1>
        <p className="mt-1 text-[13px] text-fg-subtle">
          Aceda ao painel administrativo do seu catálogo Medusa.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@minhaloja.ao"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">Palavra-passe</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              prefixSlot={<Lock className="h-3.5 w-3.5" />}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            disabled={submitting}
          >
            {submitting ? "A autenticar..." : "Continuar"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-[11px] text-fg-muted">
          <span className="h-px flex-1 bg-border-subtle" />
          <span>ou</span>
          <span className="h-px flex-1 bg-border-subtle" />
        </div>

        <Button
          type="button"
          variant="secondary"
          size="md"
          className="w-full"
          onClick={handleSandbox}
        >
          Entrar em Modo Sandbox (Preview)
        </Button>

        <p className="mt-4 text-center text-[11px] text-fg-muted leading-relaxed">
          Se o backend Medusa estiver offline, os dados locais permanecem guardados no navegador.
        </p>
      </div>
    </div>
  )
}
