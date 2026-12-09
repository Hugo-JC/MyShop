import { HttpTypes } from "@medusajs/types"
import { Heading, Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Divider from "@modules/common/components/divider"
import ProductActions from "@modules/products/components/product-actions"
import Image from "next/image"
import React, { Suspense } from "react"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
}

const ProductTemplate: React.FC<ProductTemplateProps> = ({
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

  return (
    <div
      className="content-container flex flex-col small:flex-row small:items-start py-6 relative"
      data-testid="product-container"
    >
      <div className="flex flex-col small:sticky small:top-48 small:py-0 small:max-w-[300px] w-full py-8 gap-y-6">
        <div className="flex flex-col gap-y-4 mx-auto w-full">
          {product.collection && (
            <LocalizedClientLink
              href={`/collections/${product.collection.handle}`}
              className="text-medium text-ui-fg-muted hover:text-ui-fg-subtle"
            >
              {product.collection.title}
            </LocalizedClientLink>
          )}
          <Heading
            level="h1"
            className="text-3xl leading-10 text-ui-fg-base"
            data-testid="product-title"
          >
            {product.title}
          </Heading>
          <Text
            className="text-medium text-ui-fg-subtle whitespace-pre-line"
            data-testid="product-description"
          >
            {product.description}
          </Text>
        </div>
        <Divider />
        <div className="flex flex-col gap-y-2 text-small-regular text-ui-fg-subtle">
          {product.material && (
            <div className="flex justify-between">
              <span className="font-semibold">Material</span>
              <span>{product.material}</span>
            </div>
          )}
          {product.weight && (
            <div className="flex justify-between">
              <span className="font-semibold">Weight</span>
              <span>{product.weight} g</span>
            </div>
          )}
        </div>
      </div>

      <div className="block w-full relative small:mx-16">
        <div className="flex flex-col flex-1 gap-y-4">
          {images.map((image, index) => (
            <div
              key={image.id || index}
              className="relative aspect-[29/34] w-full overflow-hidden bg-ui-bg-subtle rounded-rounded"
            >
              <Image
                src={image.url}
                priority={index <= 2}
                className="absolute inset-0 rounded-rounded object-cover"
                alt={`Product image ${index + 1}`}
                fill
                sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col small:sticky small:top-48 small:py-0 small:max-w-[300px] w-full py-8 gap-y-12">
        <Suspense fallback={<div className="h-40 bg-ui-bg-subtle animate-pulse rounded-rounded" />}>
          <ProductActions
            product={product}
            region={region}
            countryCode={countryCode}
          />
        </Suspense>
      </div>
    </div>
  )
}

export default ProductTemplate
