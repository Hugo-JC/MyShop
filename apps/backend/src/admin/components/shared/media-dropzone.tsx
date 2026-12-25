import { toast } from "@medusajs/ui"
import * as React from "react"
import { ImagePlus, Link2, Loader, Trash2 } from "../icons"
import { sdk } from "../../lib/client"
import { readFileAsDataUrl } from "../../lib/design-tokens"
import {
  compressImageFile,
  type ImageCompressionPreset,
} from "../../lib/image-compressor"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import { Input } from "../ui/input"

type UploadResponse = {
  ok: boolean
  id: string
  url: string
  key: string
  provider: string
  bytes: number
}

const ALLOWED_VIDEO_HOSTS = [
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "tiktok.com",
  "www.tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com",
  "instagram.com",
  "www.instagram.com",
]

function validateClientVideoUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== "https:") return null
    if (!ALLOWED_VIDEO_HOSTS.includes(parsed.hostname.toLowerCase())) return null
    return parsed.toString()
  } catch {
    return null
  }
}

export interface MediaDropzoneProps {
  images: string[]
  onChange: (nextImages: string[]) => void
  storeSlug?: string
  folder?: "products" | "brand" | "hero" | "editorial" | "themes"
  preset?: ImageCompressionPreset
  videoUrls?: string[]
  onVideoUrlsChange?: (nextVideoUrls: string[]) => void
  className?: string
}

export const MediaDropzone = ({
  images,
  onChange,
  storeSlug,
  folder = "products",
  preset = "product",
  videoUrls,
  onVideoUrlsChange,
  className,
}: MediaDropzoneProps) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const storeSlugRef = React.useRef(storeSlug)
  storeSlugRef.current = storeSlug
  const [urlInput, setUrlInput] = React.useState("")
  const [showUrlField, setShowUrlField] = React.useState(false)
  const [videoInput, setVideoInput] = React.useState("")
  const [isCompressing, setIsCompressing] = React.useState(false)
  const [isUploading, setIsUploading] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const busy = isCompressing || isUploading

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || busy) return
    if (!storeSlug) {
      const message = "Selecione uma loja antes de enviar imagens."
      setErrorMessage(message)
      toast.error(message)
      return
    }
    const uploadStoreSlug = storeSlug
    const files = Array.from(fileList)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }

    setErrorMessage(null)
    const compressedFiles: File[] = []
    const failures: string[] = []

    setIsCompressing(true)
    try {
      const results = await Promise.allSettled(
        files.map((file) => compressImageFile(file, preset))
      )
      results.forEach((result, idx) => {
        if (result.status === "fulfilled") {
          compressedFiles.push(result.value)
        } else {
          const reason =
            result.reason instanceof Error
              ? result.reason.message
              : `Falha ao comprimir "${files[idx].name}".`
          failures.push(reason)
        }
      })
    } finally {
      setIsCompressing(false)
    }

    const uploadedUrls: string[] = []
    if (compressedFiles.length > 0) {
      setIsUploading(true)
      try {
        for (const file of compressedFiles) {
          try {
            const dataUrl = await readFileAsDataUrl(file)
            const res = await sdk.client.fetch<UploadResponse>(
              "/admin/mystore/uploads",
              {
                method: "POST",
                body: {
                  filename: file.name,
                  mime_type: file.type || "image/webp",
                  content_base64: dataUrl,
                  store_slug: uploadStoreSlug,
                  folder,
                },
              }
            )
            if (!res?.url) {
              throw new Error("O servidor não devolveu URL da imagem.")
            }
            uploadedUrls.push(res.url)
          } catch (err) {
            const message =
              err instanceof Error
                ? err.message
                : `Falha ao enviar "${file.name}".`
            failures.push(message)
          }
        }
      } finally {
        setIsUploading(false)
      }
    }

    if (uploadedUrls.length > 0 && storeSlugRef.current === uploadStoreSlug) {
      onChange([...images, ...uploadedUrls])
      toast.success(
        uploadedUrls.length === 1
          ? "Imagem comprimida em WebP e enviada com sucesso."
          : `${uploadedUrls.length} imagens comprimidas em WebP e enviadas.`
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

  const handleAddUrl = () => {
    const trimmed = urlInput.trim()
    if (!trimmed) return
    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("invalid protocol")
      }
      onChange([...images, parsed.toString()])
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
    const valid = validateClientVideoUrl(videoInput)
    if (!valid) {
      setErrorMessage(
        "Para vídeos, use apenas links https:// do TikTok, Instagram ou YouTube."
      )
      return
    }
    if (!current.includes(valid)) {
      onVideoUrlsChange([...current, valid])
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
              key={`${src.slice(0, 32)}-${index}`}
              className="group relative aspect-square overflow-hidden rounded-[12px] bg-[var(--myshop-surface-subtle)] shadow-[var(--elevation-card-rest)]"
            >
              <img
                src={src}
                alt={`Imagem ${index + 1}`}
                className="h-full w-full object-cover"
              />
              {index === 0 && (
                <span className="absolute left-2 top-2 rounded-[7px] bg-[var(--button-inverted)]/90 px-2 py-0.5 text-[11px] font-medium text-[var(--button-inverted-fg)]">
                  Principal
                </span>
              )}
              <button
                type="button"
                aria-label="Remover imagem"
                onClick={() => onChange(images.filter((_, i) => i !== index))}
                className="absolute right-2 top-2 hidden h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--bg-base)]/95 text-[var(--myshop-danger-solid)] shadow-sm hover:bg-[var(--bg-base)] group-hover:flex cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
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
            disabled={busy || !storeSlug}
            onClick={() => fileInputRef.current?.click()}
          >
            {busy ? (
              <Loader className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
            {isCompressing
              ? "A comprimir WebP..."
              : isUploading
                ? "A enviar..."
                : "Adicionar imagem"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy || !storeSlug}
            onClick={() => setShowUrlField((prev) => !prev)}
          >
            <Link2 className="h-3.5 w-3.5" />
            Adicionar por URL
          </Button>
        </div>
        <p className="text-[12px] text-[var(--fg-subtle)]">
          Apenas JPG, PNG ou WebP (otimizado automaticamente para WebP até 1200 px).
          Vídeos devem ser adicionados por link externo.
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
            placeholder="https://exemplo.ao/produto.webp"
          />
          <Button type="button" variant="primary" size="md" onClick={handleAddUrl}>
            Inserir
          </Button>
        </div>
      )}

      {onVideoUrlsChange && (
        <div className="flex flex-col gap-2 border-t border-[var(--border-base)] pt-3">
          <p className="text-[12.5px] font-medium text-[var(--fg-base)]">
            Vídeos externos (TikTok, Instagram ou YouTube)
          </p>
          <div className="flex items-center gap-2">
            <Input
              value={videoInput}
              onChange={(e) => setVideoInput(e.target.value)}
              placeholder="https://www.tiktok.com/@loja/video/..."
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
            <ul className="flex flex-col gap-1.5">
              {(videoUrls ?? []).map((url) => (
                <li
                  key={url}
                  className="flex items-center justify-between gap-2 rounded-[9px] border border-[var(--border-base)] bg-[var(--bg-base)] px-3 py-1.5 text-[12px]"
                >
                  <span className="truncate text-[var(--fg-base)]">{url}</span>
                  <button
                    type="button"
                    aria-label="Remover vídeo"
                    onClick={() =>
                      onVideoUrlsChange((videoUrls ?? []).filter((item) => item !== url))
                    }
                    className="shrink-0 text-[var(--myshop-danger-solid)] hover:opacity-80 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
