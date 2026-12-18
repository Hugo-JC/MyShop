import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import { adminApi, getConnectionMode, type ConnectionMode } from "@/lib/sdk"
import type { AdminUser } from "@/lib/types"

type AuthContextValue = {
  user: AdminUser | null
  isLoading: boolean
  mode: ConnectionMode
  activeStoreName: string
  setActiveStoreName: (name: string) => void
  login: (email: string, password: string) => Promise<void>
  enterSandbox: () => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [mode, setMode] = useState<ConnectionMode>(getConnectionMode)
  const [activeStoreName, setActiveStoreName] = useState(
    import.meta.env.VITE_STORE_NAME || "A minha loja 2"
  )

  useEffect(() => {
    let active = true
    adminApi
      .getSessionUser()
      .then((sessionUser) => {
        if (!active) return
        setUser(sessionUser)
        setMode(getConnectionMode())
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await adminApi.login(email, password)
    setUser(res.user)
    setMode(res.mode)
  }, [])

  const enterSandbox = useCallback(() => {
    const sandboxUser = adminApi.enterSandbox()
    setUser(sandboxUser)
    setMode("sandbox")
  }, [])

  const logout = useCallback(async () => {
    await adminApi.logout()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        mode,
        activeStoreName,
        setActiveStoreName,
        login,
        enterSandbox,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider")
  return ctx
}
