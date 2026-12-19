import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Boxes, Plus } from "../components/icons"
import { Link } from "react-router-dom"
import { Button } from "../components/ui/button"

const ProductPolarisBarWidget = () => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[var(--bg-base)] px-5 py-3.5 shadow-[var(--elevation-card-rest)]">
      <div>
        <p className="text-[13.5px] font-semibold text-[var(--fg-base)]">
          Catálogo &amp; Estoque AOA
        </p>
        <p className="text-[12.5px] text-[var(--fg-subtle)]">
          Crie produtos com margem em Kwanza ou ajuste o inventário por armazém.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button asChild variant="secondary" size="sm">
          <Link to="/products/catalog-studio">
            <Boxes className="h-3.5 w-3.5" />
            Gerir estoque
          </Link>
        </Button>
        <Button asChild variant="primary" size="sm">
          <Link to="/products/catalog-studio">
            <Plus className="h-3.5 w-3.5" />
            Adicionar produto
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
