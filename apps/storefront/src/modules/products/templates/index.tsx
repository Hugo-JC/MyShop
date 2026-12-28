import { listProducts } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"
import InteractiveLink from "@modules/common/components/interactive-link"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heading, Text } from "@modules/common/components/ui"
import SmartImage from "@modules/common/components/smart-image"
import ProductActions from "@modules/products/components/product-actions"
import ProductPreview from "@modules/products/components/product-preview"
import ProductVideoPreview from "@modules/products/components/video-preview"
import { Minus, Plus } from "lucide-react"
import React, { Suspense } from "react"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
}

const ProductTemplate: React.FC<ProductTemplateProps> = async ({
  product,
  region,
  countryCode,
}) => {
  const images =
    product.images && product.images.length > 0
      ? product.images
      : product.thumbnail
        ? [{ id: "thumb", url: product.thumbnail }]
        : []

  const rawVideoUrls = (product.metadata as { video_urls?: unknown } | null)?.video_urls
  const videoUrls = Array.isArray(rawVideoUrls)
    ? rawVideoUrls.filter((u): u is string => typeof u === "string" && u.startsWith("https://"))
    : []

  const {
    response: { products: catalogProducts },
  } = await listProducts({
    regionId: region.id,
    queryParams: {
      limit: 6,
    },
  })

  const relatedProducts = (catalogProducts ?? [])
    .filter((p) => p.id !== product.id)
    .slice(0, 3)

  return (
    <div className="w-full bg-[var(--ms-bg-canvas)]">
      <div
        className="content-container flex flex-col small:flex-row small:items-start gap-8 py-8 small:py-12 relative"
        data-testid="product-container"
      >
        {/* Coluna Esquerda Sticky: Colecao, Titulo, Descricao e Acordeoes */}
        <div className="flex flex-col small:sticky small:top-28 small:max-w-[290px] w-full gap-y-5">
          <div className="flex flex-col gap-y-2.5 w-full">
            {product.collection && (
              <LocalizedClientLink
                href={`/collections/${product.collection.handle}`}
                className="text-xs font-medium text-[var(--ms-fg-muted)] hover:text-[var(--ms-accent)] transition-colors"
              >
                {product.collection.title}
              </LocalizedClientLink>
            )}
            <Heading
              level="h1"
              className="text-2xl small:text-3xl font-bold tracking-tight leading-tight text-[var(--ms-fg-primary)]"
              data-testid="product-title"
            >
              {product.title}
            </Heading>
            <Text
              className="text-sm leading-relaxed text-[var(--ms-fg-muted)] whitespace-pre-line"
              data-testid="product-description"
            >
              {product.description}
            </Text>
          </div>

          <div className="border-t border-[var(--ms-border-subtle)] divide-y divide-[var(--ms-border-subtle)]">
            <details className="group py-3.5">
              <summary className="flex items-center justify-between cursor-pointer list-none text-xs font-medium text-[var(--ms-fg-primary)]">
                <span>Informacoes do Produto</span>
                <Plus
                  className="w-4 h-4 text-[var(--ms-fg-muted)] group-open:hidden"
                  strokeWidth={1.75}
                />
                <Minus
                  className="w-4 h-4 text-[var(--ms-fg-muted)] hidden group-open:inline"
                  strokeWidth={1.75}
                />
              </summary>
              <div className="pt-3 flex flex-col gap-y-2 text-xs text-[var(--ms-fg-muted)]">
                {product.material && (
                  <div className="flex justify-between">
                    <span>Material</span>
                    <span className="font-medium text-[var(--ms-fg-primary)]">
                      {product.material}
                    </span>
                  </div>
                )}
                {product.weight && (
                  <div className="flex justify-between">
                    <span>Peso</span>
                    <span className="font-medium text-[var(--ms-fg-primary)]">
                      {product.weight} g
                    </span>
                  </div>
                )}
              </div>
            </details>

            <details className="group py-3.5">
              <summary className="flex items-center justify-between cursor-pointer list-none text-xs font-medium text-[var(--ms-fg-primary)]">
                <span>Envios e Devolucoes</span>
                <Plus
                  className="w-4 h-4 text-[var(--ms-fg-muted)] group-open:hidden"
                  strokeWidth={1.75}
                />
                <Minus
                  className="w-4 h-4 text-[var(--ms-fg-muted)] hidden group-open:inline"
                  strokeWidth={1.75}
                />
              </summary>
              <p className="pt-3 text-xs leading-relaxed text-[var(--ms-fg-muted)]">
                Entrega estimada em 2 a 3 dias uteis. Devolucoes simples ate 30
                dias apos a rececao.
              </p>
            </details>
          </div>
        </div>

        {/* Coluna Central: Galeria vertical em cartoes arredondados */}
        <div className="block flex-1 w-full max-w-[520px] mx-auto">
          <div className="flex flex-col gap-y-5">
            {images.map((image, index) => (
              <div
                key={image.id || index}
                className="relative aspect-[4/4.5] w-full overflow-hidden bg-[var(--ms-bg-subtle)] border border-[var(--ms-border-subtle)]/70 rounded-[var(--ms-radius)]"
              >
                <SmartImage
                  src={image.url}
                  priority={index <= 1}
                  className="absolute inset-0 object-contain p-6"
                  alt={`${product.title} — imagem ${index + 1}`}
                  fill
                  sizes="(max-width: 576px) 320px, (max-width: 992px) 480px, 560px"
                />
              </div>
            ))}
            {videoUrls.map((videoUrl, index) => (
              <ProductVideoPreview
                key={`${videoUrl}-${index}`}
                url={videoUrl}
                title={`${product.title} — vídeo ${index + 1}`}
              />
            ))}
          </div>
        </div>

        {/* Coluna Direita Sticky: Variantes, Preco e Botao de Compra */}
        <div className="flex flex-col small:sticky small:top-28 small:max-w-[300px] w-full gap-y-6">
          <Suspense
            fallback={
              <div className="h-40 bg-[var(--ms-bg-subtle)] animate-pulse rounded-[var(--ms-radius)]" />
            }
          >
            <ProductActions
              product={product}
              region={region}
              countryCode={countryCode}
            />
          </Suspense>
        </div>
      </div>

      {/* Secao Produtos Relacionados */}
      {relatedProducts.length > 0 && (
        <section
          data-testid="related-products-section"
          className="content-container pt-14 pb-16 border-t border-[var(--ms-border-subtle)]/70"
        >
          <div className="text-center max-w-md mx-auto mb-10 flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--ms-fg-muted)]">
              Produtos relacionados
            </span>
            <h2 className="text-xl small:text-2xl font-semibold tracking-tight text-[var(--ms-fg-primary)]">
              Tambem pode querer explorar estes produtos.
            </h2>
          </div>

          <div className="flex items-center justify-between mb-5">
            <span className="text-lg font-semibold text-[var(--ms-fg-primary)]">
              {product.collection?.title || "Catalogo"}
            </span>
            <InteractiveLink
              href={
                product.collection
                  ? `/collections/${product.collection.handle}`
                  : "/mystore"
              }
            >
              Ver tudo
            </InteractiveLink>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 small:grid-cols-3 gap-5">
            {relatedProducts.map((rel) => (
              <li key={rel.id}>
                <ProductPreview product={rel} region={region} isFeatured />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export default ProductTemplate
