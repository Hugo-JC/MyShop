import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  acquireSseConnectionSlot,
  formatSseMessage,
  getStoreEventsSince,
  subscribeStoreEvents,
} from "../../../../lib/realtime-events"
import { getAdminActorId, isStoreOwnedBy } from "../../../../lib/store-ownership"
import { MYSHOP_MODULE } from "../../../../modules/myshop"
import MyshopModuleService from "../../../../modules/myshop/service"

const HEARTBEAT_INTERVAL_MS = 25_000

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const userId = getAdminActorId(req)
  if (!userId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sessão inválida.")
  }

  const rawStoreId = req.query?.store_id
  const storeId = typeof rawStoreId === "string" ? rawStoreId.trim() : ""
  if (!storeId || storeId.length > 128) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Parametro store_id invalido ou obrigatorio."
    )
  }

  const myshopService = req.scope.resolve<MyshopModuleService>(MYSHOP_MODULE)
  const [store] = await myshopService.listMyshopStores(
    { id: storeId, owner_user_id: userId },
    { select: ["id", "owner_user_id"], take: 1 }
  )
  if (!isStoreOwnedBy(store, userId)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Loja nao encontrada.")
  }

  const releaseSlot = acquireSseConnectionSlot(store.id, userId)
  if (!releaseSlot) {
    return res.status(429).json({
      type: "too_many_streams",
      message: "Limite de ligacoes em tempo real atingido. Feche separadores antigos.",
    })
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8")
  res.setHeader("Cache-Control", "no-cache, no-transform")
  res.setHeader("Connection", "keep-alive")
  res.setHeader("X-Accel-Buffering", "no")
  if (typeof (res as unknown as { flushHeaders?: () => void }).flushHeaders === "function") {
    ;(res as unknown as { flushHeaders: () => void }).flushHeaders()
  }

  let cleaned = false
  let heartbeat: ReturnType<typeof setInterval> | null = null
  let unsubscribe: () => void = () => {}

  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    if (heartbeat) {
      clearInterval(heartbeat)
      heartbeat = null
    }
    unsubscribe()
    releaseSlot()
  }

  req.on("close", cleanup)
  req.on("error", cleanup)
  res.on("close", cleanup)

  if (res.writableEnded || res.destroyed) {
    cleanup()
    return
  }

  try {
    res.write(`retry: 3000\n: connected store=${store.id}\n\n`)
  } catch {
    cleanup()
    return
  }

  // Replay missed events on reconnect when the client supplies Last-Event-ID
  const lastEventIdHeader = req.headers["last-event-id"]
  const lastEventId = Array.isArray(lastEventIdHeader)
    ? lastEventIdHeader[0]
    : typeof lastEventIdHeader === "string"
      ? lastEventIdHeader
      : undefined

  if (lastEventId) {
    const missedEvents = getStoreEventsSince(store.id, lastEventId)
    for (const missed of missedEvents) {
      try {
        res.write(formatSseMessage(missed))
      } catch {
        cleanup()
        return
      }
    }
  }

  unsubscribe = subscribeStoreEvents(store.id, (event) => {
    if (cleaned || res.writableEnded || res.destroyed) {
      cleanup()
      return
    }
    try {
      res.write(formatSseMessage(event))
    } catch {
      cleanup()
    }
  })

  heartbeat = setInterval(() => {
    if (cleaned || res.writableEnded || res.destroyed) {
      cleanup()
      return
    }
    try {
      res.write(`: ping ${Date.now()}\n\n`)
    } catch {
      cleanup()
    }
  }, HEARTBEAT_INTERVAL_MS)
  heartbeat.unref?.()
}
