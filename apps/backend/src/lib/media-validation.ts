export const ALLOWED_RASTER_MIME_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
}

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024

export function detectRasterMimeFromMagicBytes(
  buffer: Buffer
): "image/png" | "image/jpeg" | "image/webp" | null {
  if (buffer.length < 12) {
    return null
  }
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png"
  }
  // JPEG signature: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg"
  }
  // WebP signature: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp"
  }
  return null
}

export function validateRasterImageUpload(input: {
  mimeType: string
  contentBase64: string
}):
  | {
      ok: true
      buffer: Buffer
      ext: string
      mimeType: "image/png" | "image/jpeg" | "image/webp"
    }
  | { ok: false; message: string } {
  const normalizedMime = input.mimeType.trim().toLowerCase()
  if (normalizedMime === "image/svg+xml" || normalizedMime.includes("svg")) {
    return {
      ok: false,
      message:
        "Upload de ficheiros SVG bloqueado por seguranca. Utilize PNG, JPG ou WebP.",
    }
  }

  const ext = ALLOWED_RASTER_MIME_EXTENSIONS[normalizedMime]
  if (!ext) {
    return {
      ok: false,
      message: "Tipo de ficheiro nao suportado. Utilize PNG, JPG ou WebP.",
    }
  }

  const base64Clean = input.contentBase64
    .replace(/^data:[^;]+;base64,/i, "")
    .trim()
  if (!base64Clean || !/^[A-Za-z0-9+/=\s]+$/.test(base64Clean)) {
    return {
      ok: false,
      message: "Conteudo base64 invalido.",
    }
  }

  const buffer = Buffer.from(base64Clean, "base64")
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      message: "O ficheiro excede o limite de 4 MB ou esta vazio.",
    }
  }

  const detectedMime = detectRasterMimeFromMagicBytes(buffer)
  if (!detectedMime) {
    return {
      ok: false,
      message:
        "Assinatura binaria invalida. O ficheiro nao e uma imagem PNG, JPG ou WebP valida.",
    }
  }

  const expectedCanonical =
    normalizedMime === "image/jpg" ? "image/jpeg" : normalizedMime
  if (detectedMime !== expectedCanonical) {
    return {
      ok: false,
      message: "O tipo MIME declarado nao corresponde ao conteudo real da imagem.",
    }
  }

  return {
    ok: true,
    buffer,
    ext: ALLOWED_RASTER_MIME_EXTENSIONS[detectedMime] || ext,
    mimeType: detectedMime,
  }
}
