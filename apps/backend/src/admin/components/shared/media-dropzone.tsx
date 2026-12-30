import { toast } from "@medusajs/ui"
import * as React from "react"
import { ImagePlus, Link2, Loader, RefreshCw, Trash2 } from "../icons"
import { sdk } from "../../lib/client"
import { readFileAsDataUrl } from "../../lib/design-tokens"
import {
  compressImageFile,
  type ImageCompressionPreset,
} from "../../lib/image-compressor"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import { Input } from "../ui/input"
import { VideoPreview, classifyVideoUrl } from "./video-preview"

type UploadResponse = {
  ok: boolean
  id: string
  url: string
  key: string
  provider: string
  bytes: number
}

type PresignBatchResponse = {
  mode: "direct" | "fallback-server"
  provider: "tigris" | "local"
  uploads: Array<{
    client_id: string
    uploadUrl: string
    publicUrl: string
    key: string
    headers: Record<string, string>
  }>
}

type PendingUploadItem = {
  id: string
  name: string
  file: File
  status: "compressing" | "signing" | "uploading" | "error"
  error?: string
}

export interface MediaDropzoneProps {
  images: string[]
  onChange: (nextImages: string[]) => void
  storeSlug?: string
  folder?: "products" | "brand" | "hero" | "editorial" | "themes"
  productId?: string
  entityId?: string
  preset?: ImageCompressionPreset
  videoUrls?: string[]
  onVideoUrlsChange?: (nextVideoUrls: string[]) => void
  className?: string
}

function mergeUniqueImageUrls(existing: string[], incoming: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of [...existing, ...incoming]) {
    const trimmed = raw.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }
  return result
}

export const MediaDropzone = ({
  images,
  onChange,
  storeSlug,
  folder = "products",
  productId,
  entityId,
  preset = "product",
  videoUrls,
  onVideoUrlsChange,
  className,
}: MediaDropzoneProps) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const storeSlugRef = React.useRef(storeSlug)
  storeSlugRef.current = storeSlug
  const imagesRef = React.useRef(images)
  imagesRef.current = images

  const [urlInput, setUrlInput] = React.useState("")
  const [showUrlField, setShowUrlField] = React.useState(false)
  const [videoInput, setVideoInput] = React.useState("")
  const [pendingItems, setPendingItems] = React.useState<PendingUploadItem[]>([])
  const [failedPreviewUrls, setFailedPreviewUrls] = React.useState<Set<string>>(
    () => new Set()
  )
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const busy = pendingItems.some((item) => item.status !== "error")

  const handleRemoveImage = (indexToRemove: number) => {
    const targetUrl = images[indexToRemove]
    onChange(images.filter((_, i) => i !== indexToRemove))
    if (!targetUrl || !storeSlug) return
    const isManagedMedia =
      targetUrl.includes("/media/myshop/") ||
      targetUrl.includes("/myshop/") ||
      targetUrl.includes("/static/uploads/")
    if (!isManagedMedia) return

    void sdk.client
      .fetch("/admin/mystore/uploads", {
        method: "DELETE",
        body: {
          store_slug: storeSlug,
          url: targetUrl,
        },
      })
      .catch(() => {
        // Non-blocking: UI already removed the reference; object cleanup is best-effort
      })
  }

  const uploadSingleFile = async (
    itemId: string,
    file: File,
    uploadStoreSlug: string,
    presigned?: PresignBatchResponse["uploads"][number]
  ): Promise<string> => {
    setPendingItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, status: "uploading", error: undefined } : item
      )
    )

    if (presigned) {
      try {
        const response = await fetch(presigned.uploadUrl, {
          method: "PUT",
          headers: presigned.headers,
          body: file,
        })
        if (response.ok) {
          return presigned.publicUrl
        }
        console.warn(
          `[MediaDropzone] Upload direto Tigris devolveu HTTP ${response.status}; a usar envio pelo servidor.`
        )
      } catch (err) {
        console.warn(
          "[MediaDropzone] Upload direto Tigris falhou (verifique CORS do bucket); a usar envio pelo servidor.",
          err instanceof Error ? err.message : err
        )
      }
    }

    const dataUrl = await readFileAsDataUrl(file)
    const res = await sdk.client.fetch<UploadResponse>("/admin/mystore/uploads", {
      method: "POST",
      body: {
        filename: file.name,
        mime_type: file.type || "image/webp",
        content_base64: dataUrl,
        store_slug: uploadStoreSlug,
        folder,
        ...(productId ? { product_id: productId } : {}),
        ...(entityId ? { entity_id: entityId } : {}),
      },
    })
    if (!res?.url) {
      throw new Error("O servidor não devolveu URL da imagem.")
    }
    return res.url
  }

  const processBatch = async (rawFiles: File[]) => {
    if (!storeSlug) {
      const message = "Selecione uma loja antes de enviar imagens."
      setErrorMessage(message)
      toast.error(message)
      return
    }
    const uploadStoreSlug = storeSlug
    setErrorMessage(null)

    const initialItems: PendingUploadItem[] = rawFiles.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      name: file.name,
      file,
      status: "compressing",
    }))
    setPendingItems((prev) => [...prev, ...initialItems])

    const compressedResults = await Promise.allSettled(
      initialItems.map(async (item) => ({
        item,
        file: await compressImageFile(item.file, preset),
      }))
    )

    const ready: Array<{ item: PendingUploadItem; file: File }> = []
    const failures: string[] = []

    compressedResults.forEach((result, idx) => {
      const item = initialItems[idx]
      if (result.status === "fulfilled") {
        ready.push(result.value)
      } else {
        const msg =
          result.reason instanceof Error
            ? result.reason.message
            : `Falha ao comprimir "${item.name}".`
        failures.push(msg)
        setPendingItems((prev) =>
          prev.map((entry) =>
            entry.id === item.id ? { ...entry, status: "error", error: msg } : entry
          )
        )
      }
    })

    if (ready.length === 0) {
      if (failures.length > 0) {
        setErrorMessage(failures[0])
        toast.error(failures[0])
      }
      return
    }

    setPendingItems((prev) =>
      prev.map((entry) =>
        ready.some((r) => r.item.id === entry.id)
          ? { ...entry, status: "signing" }
          : entry
      )
    )

    let presignMap = new Map<string, PresignBatchResponse["uploads"][number]>()
    try {
      const presignRes = await sdk.client.fetch<PresignBatchResponse>(
        "/admin/mystore/uploads/presign",
        {
          method: "POST",
          body: {
            store_slug: uploadStoreSlug,
            folder,
            ...(productId ? { product_id: productId } : {}),
            ...(entityId ? { entity_id: entityId } : {}),
            visibility: "public",
            files: ready.map(({ item, file }) => ({
              client_id: item.id,
              filename: file.name,
              mime_type: file.type || "image/webp",
              size_bytes: file.size,
            })),
          },
        }
      )
      if (presignRes?.mode === "direct" && presignRes.uploads?.length) {
        presignMap = new Map(
          presignRes.uploads.map((entry) => [entry.client_id, entry])
        )
      }
    } catch (err) {
      console.warn(
        "[MediaDropzone] Presign indisponivel; a usar envio pelo servidor.",
        err instanceof Error ? err.message : err
      )
    }

    const uploadedUrls: string[] = []
    await Promise.allSettled(
      ready.map(async ({ item, file }) => {
        try {
          const url = await uploadSingleFile(
            item.id,
            file,
            uploadStoreSlug,
            presignMap.get(item.id)
          )
          uploadedUrls.push(url)
          setPendingItems((prev) => prev.filter((entry) => entry.id !== item.id))
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : `Falha ao enviar "${file.name}".`
          failures.push(msg)
          setPendingItems((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? { ...entry, file, status: "error", error: msg }
                : entry
            )
          )
        }
      })
    )

    if (uploadedUrls.length > 0 && storeSlugRef.current === uploadStoreSlug) {
      setFailedPreviewUrls((prev) => {
        if (prev.size === 0) return prev
        const next = new Set(prev)
        for (const url of uploadedUrls) {
          next.delete(url)
        }
        return next
      })
      const merged = mergeUniqueImageUrls(imagesRef.current, uploadedUrls)
      const replacedCount =
        imagesRef.current.length + uploadedUrls.length - merged.length
      onChange(merged)
      toast.success(
        replacedCount > 0 && uploadedUrls.length === 1
          ? "Imagem substituída com sucesso (sem duplicação)."
          : uploadedUrls.length === 1
            ? "Imagem comprimida em WebP e enviada com sucesso."
            : `${uploadedUrls.length} imagens comprimidas em WebP e enviadas em paralelo.`
      )
    }

    if (uploadedUrls.length > 0 && storeSlugRef.current !== uploadStoreSlug) {
      failures.push(
        "A loja mudou durante o envio; as imagens não foram associadas ao novo rascunho."
      )
    }

    if (failures.length > 0) {
      const firstError = failures[0]
      setErrorMessage(
        failures.length === 1
          ? firstError
          : `${failures.length} ficheiro(s) falharam. Primeiro erro: ${firstError}`
      )
      toast.error(firstError)
    }
  }

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
    await processBatch(files)
  }

  const retryItem = async (failedItem: PendingUploadItem) => {
    setPendingItems((prev) => prev.filter((entry) => entry.id !== failedItem.id))
    await processBatch([failedItem.file])
  }

  const handleAddUrl = () => {
    const trimmed = urlInput.trim()
    if (!trimmed) return
    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("invalid protocol")
      }
      onChange(mergeUniqueImageUrls(images, [parsed.toString()]))
      setUrlInput("")
      setShowUrlField(false)
      setErrorMessage(null)
    } catch {
      setErrorMessage("Insira um URL de imagem válido (https://...).")
    }
  }

  const handleAddVideoUrl = () => {
    if (!onVideoUrlsChange) return
    const current = videoUrls ?? []
    const classified = classifyVideoUrl(videoInput)
    if (!classified) {
      setErrorMessage(
        "Use apenas links https:// do YouTube, Vimeo, TikTok, Instagram ou vídeo direto (.mp4/.webm/.m3u8)."
      )
      return
    }
    if (!current.includes(classified.url)) {
      onVideoUrlsChange([...current, classified.url])
    }
    setVideoInput("")
    setErrorMessage(null)
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {images.map((src, index) => (
            <div
              key={`${src}-${index}`}
              className="group relative aspect-square overflow-hidden rounded-[12px] bg-[var(--myshop-surface-subtle)] shadow-[var(--elevation-card-rest)]"
            >
              {failedPreviewUrls.has(src) ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center text-[11px] text-[var(--fg-subtle)]">
                  <ImagePlus className="h-5 w-5 opacity-60" />
                  <span>Pré-visualização indisponível</span>
                </div>
              ) : (
                <img
                  src={src}
                  alt={`Imagem ${index + 1}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedPreviewUrls((prev) => {
                      const next = new Set(prev)
                      next.add(src)
                      return next
                    })
                  }
                  className="h-full w-full object-cover"
                />
              )}
              {index === 0 && (
                <span className="absolute left-2 top-2 rounded-[7px] bg-[var(--button-inverted)]/90 px-2 py-0.5 text-[11px] font-medium text-[var(--button-inverted-fg)]">
                  Principal
                </span>
              )}
              <button
                type="button"
                aria-label="Remover imagem"
                onClick={() => handleRemoveImage(index)}
                className="absolute right-2 top-2 hidden h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--bg-base)]/95 text-[var(--myshop-danger-solid)] shadow-sm hover:bg-[var(--bg-base)] group-hover:flex cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {pendingItems.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {pendingItems.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--border-base)] bg-[var(--bg-base)] px-3 py-2 text-[12px]"
            >
              <div className="flex min-w-0 items-center gap-2">
                {item.status !== "error" && (
                  <Loader className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--fg-subtle)]" />
                )}
                <span className="truncate font-medium text-[var(--fg-base)]">
                  {item.name}
                </span>
                <span className="shrink-0 text-[11px] text-[var(--fg-subtle)]">
                  {item.status === "compressing"
                    ? "A comprimir..."
                    : item.status === "signing"
                      ? "A preparar Tigris..."
                      : item.status === "uploading"
                        ? "A enviar..."
                        : item.error || "Erro"}
                </span>
              </div>
              {item.status === "error" && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void retryItem(item)}
                    className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-base)] px-2 py-0.5 text-[11px] font-medium text-[var(--fg-base)] hover:bg-[var(--myshop-surface-subtle)] cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Repetir
                  </button>
                  <button
                    type="button"
                    aria-label="Descartar ficheiro"
                    onClick={() =>
                      setPendingItems((prev) =>
                        prev.filter((entry) => entry.id !== item.id)
                      )
                    }
                    className="text-[var(--myshop-danger-solid)] hover:opacity-80 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void handleFiles(e.dataTransfer.files)
        }}
        className="flex flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--myshop-surface-subtle)] px-4 py-6 text-center transition-colors hover:border-[var(--border-interactive)]"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!storeSlug}
            onClick={() => fileInputRef.current?.click()}
          >
            {busy ? (
              <Loader className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
            {busy ? "A otimizar e enviar..." : "Adicionar imagem"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!storeSlug}
            onClick={() => setShowUrlField((prev) => !prev)}
          >
            <Link2 className="h-3.5 w-3.5" />
            Adicionar por URL
          </Button>
        </div>
        <p className="text-[12px] text-[var(--fg-subtle)]">
          JPG, PNG ou WebP otimizado automaticamente para WebP e enviado em paralelo para
          Tigris Storage. Vídeos são adicionados apenas por link externo.
        </p>
      </div>

      {errorMessage && (
        <p className="text-[12px] text-[var(--myshop-danger)]" role="alert">
          {errorMessage}
        </p>
      )}

      {showUrlField && (
        <div className="flex items-center gap-2">
          <Input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://cdn.exemplo.ao/produto.webp"
          />
          <Button type="button" variant="primary" size="md" onClick={handleAddUrl}>
            Inserir
          </Button>
        </div>
      )}

      {onVideoUrlsChange && (
        <div className="flex flex-col gap-2.5 border-t border-[var(--border-base)] pt-3">
          <p className="text-[12.5px] font-medium text-[var(--fg-base)]">
            Vídeos externos (pré-visualização Vidstack: YouTube, Vimeo, MP4 + TikTok/Instagram)
          </p>
          <div className="flex items-center gap-2">
            <Input
              value={videoInput}
              onChange={(e) => setVideoInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... ou https://vimeo.com/..."
            />
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleAddVideoUrl}
            >
              Adicionar vídeo
            </Button>
          </div>
          {(videoUrls ?? []).length > 0 && (
            <div className="grid grid-cols-1 gap-2.5">
              {(videoUrls ?? []).map((url) => (
                <div
                  key={url}
                  className="flex flex-col gap-2 rounded-[12px] border border-[var(--border-base)] bg-[var(--bg-base)] p-2.5"
                >
                  <VideoPreview url={url} />
                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="truncate text-[var(--fg-subtle)]">{url}</span>
                    <button
                      type="button"
                      aria-label="Remover vídeo"
                      onClick={() =>
                        onVideoUrlsChange(
                          (videoUrls ?? []).filter((item) => item !== url)
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1 text-[var(--myshop-danger-solid)] hover:opacity-80 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
