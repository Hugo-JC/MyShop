import * as React from "react"
import { ImagePlus, Link2, Trash2 } from "lucide-react"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import { Input } from "../ui/input"

export interface MediaDropzoneProps {
  images: string[]
  onChange: (nextImages: string[]) => void
  className?: string
}

export const MediaDropzone = ({
  images,
  onChange,
  className,
}: MediaDropzoneProps) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const [urlInput, setUrlInput] = React.useState("")
  const [showUrlField, setShowUrlField] = React.useState(false)

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const readers = Array.from(fileList).map(
      (file) =>
        new Promise<string>((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result || ""))
          reader.readAsDataURL(file)
        })
    )
    Promise.all(readers).then((results) => {
      const valid = results.filter(Boolean)
      if (valid.length > 0) {
        onChange([...images, ...valid])
      }
    })
  }

  const handleAddUrl = () => {
    const trimmed = urlInput.trim()
    if (!trimmed) return
    onChange([...images, trimmed])
    setUrlInput("")
    setShowUrlField(false)
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {images.map((src, index) => (
            <div
              key={`${src.slice(0, 24)}-${index}`}
              className="group relative aspect-square overflow-hidden rounded-[10px] border border-[#E3E3E3] bg-[#F7F7F7]"
            >
              <img
                src={src}
                alt={`Imagem ${index + 1}`}
                className="h-full w-full object-cover"
              />
              {index === 0 && (
                <span className="absolute left-2 top-2 rounded-[5px] bg-[#1A1A1A]/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  Principal
                </span>
              )}
              <button
                type="button"
                aria-label="Remover imagem"
                onClick={() => onChange(images.filter((_, i) => i !== index))}
                className="absolute right-2 top-2 hidden h-6 w-6 items-center justify-center rounded-[6px] bg-white/95 text-[#8E1F0B] shadow-sm hover:bg-white group-hover:flex cursor-pointer"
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
          handleFiles(e.dataTransfer.files)
        }}
        className="flex flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-[#C9C9C9] bg-[#FAFAFA] px-4 py-6 text-center transition-colors hover:border-[#8A8A8A]"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Adicionar ficheiro
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowUrlField((prev) => !prev)}
          >
            <Link2 className="h-3.5 w-3.5" />
            Adicionar por URL
          </Button>
        </div>
        <p className="text-[12px] text-[#616161]">
          Arraste imagens para aqui ou selecione PNG, JPG ou WEBP.
        </p>
      </div>

      {showUrlField && (
        <div className="flex items-center gap-2">
          <Input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://exemplo.ao/produto.jpg"
          />
          <Button type="button" variant="primary" size="md" onClick={handleAddUrl}>
            Inserir
          </Button>
        </div>
      )}
    </div>
  )
}
