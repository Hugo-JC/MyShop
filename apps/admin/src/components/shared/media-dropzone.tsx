import { useRef, useState } from "react"
import { ImagePlus, Link2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export function MediaDropzone({
  images,
  onChange,
}: {
  images: string[]
  onChange: (next: string[]) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [urlMode, setUrlMode] = useState(false)
  const [urlInput, setUrlInput] = useState("")
  const [isDragging, setIsDragging] = useState(false)

  const handleFiles = (files: FileList | null) => {
    if (!files?.length) return
    const nextUrls: string[] = []
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith("image/")) return
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === "string") {
          onChange([...images, ...nextUrls, reader.result])
        }
      }
      reader.readAsDataURL(file)
    })
  }

  const handleAddUrl = () => {
    const trimmed = urlInput.trim()
    if (!trimmed) return
    onChange([...images, trimmed])
    setUrlInput("")
    setUrlMode(false)
  }

  const handleRemove = (index: number) => {
    onChange(images.filter((_, idx) => idx !== index))
  }

  return (
    <div className="space-y-3">
      {images.length > 0 ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {images.map((src, idx) => (
            <div
              key={`${src.slice(0, 24)}-${idx}`}
              className="group relative aspect-square overflow-hidden rounded-xl border border-border-base bg-surface-subtle"
            >
              <img
                src={src}
                alt={`Mídia ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              {idx === 0 ? (
                <span className="absolute left-1.5 top-1.5 rounded bg-rail-bg/85 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  Principal
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                aria-label="Remover imagem"
                className="absolute right-1.5 top-1.5 rounded-md bg-white/90 p-1 text-fg-base opacity-0 shadow-sm transition-opacity group-hover:opacity-100 hover:bg-[#FEE8E7] hover:text-[#B5260B] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
        className={cn(
          "flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
          isDragging
            ? "border-interactive bg-[#F4F8FF]"
            : "border-[#CFCFCF] bg-surface-subtle/40 hover:bg-surface-subtle/70"
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="mb-2 flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Carregar imagem
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setUrlMode((v) => !v)}
          >
            <Link2 className="h-3.5 w-3.5" />
            Adicionar por URL
          </Button>
        </div>
        <p className="text-[11px] text-fg-muted">
          Arraste ficheiros PNG, JPG ou WEBP para aqui
        </p>

        {urlMode ? (
          <div className="mt-3 flex w-full max-w-sm items-center gap-1.5">
            <Input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://..."
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handleAddUrl()
                }
              }}
            />
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleAddUrl}
            >
              Adicionar
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
