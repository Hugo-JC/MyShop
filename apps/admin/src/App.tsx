import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom"
import { Toaster } from "sonner"
import { AppShell } from "@/components/layout/app-shell"
import { SettingsShell } from "@/components/layout/settings-shell"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AuthProvider, useAuth } from "@/context/auth-context"
import { AnalyticsPage } from "@/pages/analytics-page"
import { CollectionFormPage } from "@/pages/collection-form-page"
import { CollectionsPage } from "@/pages/collections-page"
import { CustomerFormPage } from "@/pages/customer-form-page"
import { CustomersPage } from "@/pages/customers-page"
import { DiscountFormPage } from "@/pages/discount-form-page"
import { DiscountsPage } from "@/pages/discounts-page"
import { DraftOrdersPage } from "@/pages/draft-orders-page"
import { HomePage } from "@/pages/home-page"
import { InventoryPage } from "@/pages/inventory-page"
import { LoginPage } from "@/pages/login-page"
import { MarketsPage } from "@/pages/markets-page"
import { OrderDetailPage } from "@/pages/order-detail-page"
import { OrdersPage } from "@/pages/orders-page"
import { PriceListsPage } from "@/pages/price-lists-page"
import { ProductFormPage } from "@/pages/product-form-page"
import { ProductsPage } from "@/pages/products-page"
import { SalesChannelsPage } from "@/pages/sales-channels-page"
import { ApiKeysSettingsPage } from "@/pages/settings/api-keys-settings-page"
import { GeneralSettingsPage } from "@/pages/settings/general-settings-page"
import { IntegrationsSettingsPage } from "@/pages/settings/integrations-settings-page"
import { LocationsSettingsPage } from "@/pages/settings/locations-settings-page"
import { PaymentsSettingsPage } from "@/pages/settings/payments-settings-page"
import { ShippingSettingsPage } from "@/pages/settings/shipping-settings-page"
import { StoresSettingsPage } from "@/pages/settings/stores-settings-page"
import { UsersSettingsPage } from "@/pages/settings/users-settings-page"

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
    },
  },
})

function ProtectedLayout() {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-rail-bg text-[13px] text-rail-muted">
        A carregar painel administrativo...
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <AppShell />
}

function SettingsOutlet() {
  return (
    <SettingsShell>
      <Outlet />
    </SettingsShell>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider delayDuration={250}>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route element={<ProtectedLayout />}>
                <Route path="/" element={<HomePage />} />

                <Route path="/pedidos" element={<OrdersPage />} />
                <Route path="/pedidos/:id" element={<OrderDetailPage />} />
                <Route path="/rascunhos" element={<DraftOrdersPage />} />

                <Route path="/produtos" element={<ProductsPage />} />
                <Route path="/produtos/novo" element={<ProductFormPage />} />
                <Route path="/produtos/:id" element={<ProductFormPage />} />

                <Route path="/colecoes" element={<CollectionsPage />} />
                <Route path="/colecoes/novo" element={<CollectionFormPage />} />
                <Route path="/colecoes/:id" element={<CollectionFormPage />} />

                <Route path="/estoque" element={<InventoryPage />} />

                <Route path="/clientes" element={<CustomersPage />} />
                <Route path="/clientes/novo" element={<CustomerFormPage />} />
                <Route path="/clientes/:id" element={<CustomerFormPage />} />

                <Route path="/descontos" element={<DiscountsPage />} />
                <Route path="/descontos/novo" element={<DiscountFormPage />} />

                <Route path="/mercados" element={<MarketsPage />} />
                <Route
                  path="/mercados/listas-precos"
                  element={<PriceListsPage />}
                />
                <Route
                  path="/mercados/canais"
                  element={<SalesChannelsPage />}
                />

                <Route path="/analises" element={<AnalyticsPage />} />

                <Route path="/configuracoes" element={<SettingsOutlet />}>
                  <Route index element={<GeneralSettingsPage />} />
                  <Route
                    path="utilizadores"
                    element={<UsersSettingsPage />}
                  />
                  <Route
                    path="pagamentos"
                    element={<PaymentsSettingsPage />}
                  />
                  <Route path="envios" element={<ShippingSettingsPage />} />
                  <Route path="locais" element={<LocationsSettingsPage />} />
                  <Route path="chaves-api" element={<ApiKeysSettingsPage />} />
                  <Route path="lojas" element={<StoresSettingsPage />} />
                  <Route
                    path="integracoes"
                    element={<IntegrationsSettingsPage />}
                  />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
          <Toaster position="bottom-center" richColors closeButton />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
export default App
