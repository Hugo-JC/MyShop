import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Boxes, Plus } from "lucide-react"
import { Link } from "react-router-dom"
import { Button } from "../components/ui/button"

const ProductPolarisBarWidget = () => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E3E3E3] bg-[#FFFFFF] px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div>
        <p className="text-[13px] font-semibold text-[#303030]">
          Estúdio Polaris &amp; Estoque AOA
        </p>
        <p className="text-[12px] text-[#616161]">
          Crie produtos com calculadora de margem em Kwanza ou ajuste o inventário por armazém.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button asChild variant="secondary" size="sm">
          <Link to="/products/catalog-studio">
            <Boxes className="h-3.5 w-3.5" />
            Gerir Estoque
          </Link>
        </Button>
        <Button asChild variant="primary" size="sm">
          <Link to="/products/catalog-studio">
            <Plus className="h-3.5 w-3.5" />
            Adicionar Produto Polaris
          </Link>
        </Button>
      </div>
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "product.list",
})

export default ProductPolarisBarWidget
