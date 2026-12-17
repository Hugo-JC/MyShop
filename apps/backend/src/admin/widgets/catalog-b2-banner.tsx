import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Photo } from "@medusajs/icons"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { sdk } from "../lib/client"

type UploadStatusResponse = {
  provider: string
  configured: boolean
  bucket: string | null
}

const CatalogB2BannerWidget = () => {
  const { data } = useQuery({
    queryKey: ["mystore-upload-storage-status"],
    queryFn: () =>
      sdk.client.fetch<UploadStatusResponse>("/admin/mystore/uploads"),
    staleTime: 60_000,
  })

  const isB2 = data?.provider === "backblaze_b2" && data?.configured

  return (
    <Container className="mb-4 rounded-2xl border-0 bg-white p-5 shadow-[0_4px_30px_-10px_rgba(24,24,27,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F6F6F4] text-[#1A1C20]">
            <Photo className="h-5 w-5" />
          </div>
          <div>
            <Heading level="h2" className="text-sm font-semibold text-[#1A1C20]">
              Mídia do Catálogo fora do PostgreSQL (Backblaze B2)
            </Heading>
            <Text size="xsmall" className="mt-0.5 text-[#5A606D]">
              {isB2
                ? `Bucket Backblaze B2 conectado (${data?.bucket}) para fotografias de produtos e ativos das montras.`
                : "Configure B2_BUCKET e B2_KEY_ID para armazenar imagens de produtos diretamente no Backblaze B2."}
            </Text>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/integrations">
            <Button size="small" variant="secondary" className="rounded-xl">
              Ver Storage B2
            </Button>
          </Link>
          <Link to="/marketplace">
            <Button
              size="small"
              className="rounded-xl bg-[#1F2937] text-white hover:bg-[#111827]"
            >
              Marketplace
            </Button>
          </Link>
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.list.before",
})

export default CatalogB2BannerWidget
