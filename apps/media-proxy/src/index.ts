import { AwsClient } from "aws4fetch"
import {
  buildB2ObjectUrl,
  CORS_HEADERS,
  isAllowedImageContentType,
  sanitizeImageResponseHeaders,
  validateProxyObjectPath,
} from "./proxy-utils"

export interface Env {
  B2_KEY_ID: string
  B2_APPLICATION_KEY: string
  B2_BUCKET: string
  B2_REGION: string
  B2_ENDPOINT?: string
}

function errorResponse(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: true, message }), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": "*",
    },
  })
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: {
          ...CORS_HEADERS,
          Allow: "GET, HEAD, OPTIONS",
          "Cache-Control": "no-store",
        },
      })
    }

    if (!env.B2_KEY_ID || !env.B2_APPLICATION_KEY || !env.B2_BUCKET || !env.B2_REGION) {
      return errorResponse(500, "Configuracao do bucket privado B2 incompleta no Worker.")
    }

    const url = new URL(request.url)
    const pathCheck = validateProxyObjectPath(url.pathname)
    if (!pathCheck.ok) {
      return errorResponse(pathCheck.status, pathCheck.message)
    }

    // Canonical GET cache key avoids query-string cache-busting bypasses.
    const cacheUrl = new URL(url.pathname, url.origin).toString()
    const cacheKey = new Request(cacheUrl, { method: "GET" })
    const cache = (caches as unknown as { default: Cache }).default

    const isRangeRequest = request.headers.has("Range")
    if (!isRangeRequest) {
      const cached = await cache.match(cacheKey)
      if (cached) {
        if (request.method === "HEAD") {
          return new Response(null, { status: cached.status, headers: cached.headers })
        }
        return cached
      }
    }

    const b2Url = buildB2ObjectUrl({
      endpoint: env.B2_ENDPOINT,
      region: env.B2_REGION,
      bucket: env.B2_BUCKET,
      key: pathCheck.key,
    })

    const aws = new AwsClient({
      accessKeyId: env.B2_KEY_ID,
      secretAccessKey: env.B2_APPLICATION_KEY,
      service: "s3",
      region: env.B2_REGION,
    })

    const forwardHeaders = new Headers()
    const ifNoneMatch = request.headers.get("If-None-Match")
    const ifModifiedSince = request.headers.get("If-Modified-Since")
    const range = request.headers.get("Range")
    if (ifNoneMatch) forwardHeaders.set("If-None-Match", ifNoneMatch)
    if (ifModifiedSince) forwardHeaders.set("If-Modified-Since", ifModifiedSince)
    if (range) forwardHeaders.set("Range", range)

    let upstream: Response
    try {
      const signed = await aws.sign(b2Url, {
        method: request.method,
        headers: forwardHeaders,
      })
      upstream = await fetch(signed)
    } catch {
      return errorResponse(502, "Falha ao contactar o armazenamento Backblaze B2.")
    }

    if (upstream.status === 404) {
      return errorResponse(404, "Imagem nao encontrada.")
    }

    if (upstream.status === 304) {
      return new Response(null, {
        status: 304,
        headers: sanitizeImageResponseHeaders(upstream.headers),
      })
    }

    if (upstream.status !== 200 && upstream.status !== 206) {
      return errorResponse(502, `Erro inesperado do armazenamento (${upstream.status}).`)
    }

    const contentType = upstream.headers.get("Content-Type")
    if (!isAllowedImageContentType(contentType)) {
      return errorResponse(
        415,
        "Tipo de ficheiro bloqueado pelo proxy. Apenas imagens WebP, JPG e PNG sao servidas."
      )
    }

    const cleanHeaders = sanitizeImageResponseHeaders(upstream.headers)
    const finalResponse = new Response(
      request.method === "HEAD" ? null : upstream.body,
      {
        status: upstream.status,
        headers: cleanHeaders,
      }
    )

    // Only cache complete 200 GET responses in the edge cache.
    if (request.method === "GET" && upstream.status === 200 && !isRangeRequest) {
      ctx.waitUntil(cache.put(cacheKey, finalResponse.clone()))
    }

    return finalResponse
  },
}
