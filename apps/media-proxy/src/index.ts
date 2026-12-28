import { AwsClient } from "aws4fetch"
import {
  buildTigrisObjectUrl,
  CORS_HEADERS,
  isAllowedPublicImageContentType,
  sanitizePublicImageHeaders,
  validateProxyObjectPath,
} from "./proxy-utils"

export interface Env {
  TIGRIS_ACCESS_KEY_ID: string
  TIGRIS_SECRET_ACCESS_KEY: string
  TIGRIS_PRIVATE_BUCKET: string
  TIGRIS_REGION?: string
  TIGRIS_ENDPOINT?: string
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void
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
    ctx?: WorkerExecutionContext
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

    if (
      !env.TIGRIS_ACCESS_KEY_ID ||
      !env.TIGRIS_SECRET_ACCESS_KEY ||
      !env.TIGRIS_PRIVATE_BUCKET
    ) {
      return errorResponse(
        500,
        "Configuracao do bucket privado Tigris incompleta no Worker."
      )
    }

    const url = new URL(request.url)
    const pathCheck = validateProxyObjectPath(url.pathname)
    if (!pathCheck.ok) {
      return errorResponse(pathCheck.status, pathCheck.message)
    }

    // Serve immutable catalog images straight from Cloudflare Edge cache when warm
    const edgeCache =
      typeof caches !== "undefined"
        ? (caches as unknown as { default?: Cache }).default
        : undefined
    const hasRange = Boolean(request.headers.get("Range"))
    const cacheKey = new Request(url.toString(), { method: "GET" })
    if (edgeCache && request.method === "GET" && !hasRange) {
      const cached = await edgeCache.match(cacheKey)
      if (cached) {
        return cached
      }
    }

    const tigrisUrl = buildTigrisObjectUrl({
      endpoint: env.TIGRIS_ENDPOINT,
      bucket: env.TIGRIS_PRIVATE_BUCKET,
      key: pathCheck.key,
    })

    const aws = new AwsClient({
      accessKeyId: env.TIGRIS_ACCESS_KEY_ID,
      secretAccessKey: env.TIGRIS_SECRET_ACCESS_KEY,
      service: "s3",
      region: env.TIGRIS_REGION || "auto",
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
      const signed = await aws.sign(tigrisUrl, {
        method: request.method,
        headers: forwardHeaders,
      })
      upstream = await fetch(signed)
    } catch {
      return errorResponse(502, "Falha ao contactar o armazenamento Tigris.")
    }

    if (upstream.status === 404) {
      return errorResponse(404, "Imagem nao encontrada.")
    }

    if (upstream.status === 304) {
      return new Response(null, {
        status: 304,
        headers: sanitizePublicImageHeaders(upstream.headers),
      })
    }

    if (upstream.status !== 200 && upstream.status !== 206) {
      return errorResponse(
        502,
        `Erro inesperado do armazenamento (${upstream.status}).`
      )
    }

    const contentType = upstream.headers.get("Content-Type")
    if (!isAllowedPublicImageContentType(contentType)) {
      return errorResponse(
        415,
        "Tipo de ficheiro bloqueado. Apenas imagens WebP, JPEG ou PNG sao permitidas."
      )
    }

    const cleanHeaders = sanitizePublicImageHeaders(upstream.headers)
    const response = new Response(request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers: cleanHeaders,
    })

    if (edgeCache && request.method === "GET" && upstream.status === 200 && !hasRange) {
      const cachePut = edgeCache.put(cacheKey, response.clone())
      if (ctx?.waitUntil) {
        ctx.waitUntil(cachePut)
      } else {
        await cachePut
      }
    }

    return response
  },
}
