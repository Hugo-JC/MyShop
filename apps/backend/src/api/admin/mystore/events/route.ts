import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  formatSseMessage,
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
  if (!storeId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Parametro store_id e obrigatorio."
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

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8")
  res.setHeader("Cache-Control", "no-cache, no-transform")
  res.setHeader("Connection", "keep-alive")
  res.setHeader("X-Accel-Buffering", "no")
  if (typeof (res as unknown as { flushHeaders?: () => void }).flushHeaders === "function") {
    ;(res as unknown as { flushHeaders: () => void }).flushHeaders()
  }

  res.write(`: connected store=${store.id}\n\n`)

  const unsubscribe = subscribeStoreEvents(store.id, (event) => {
    try {
      res.write(formatSseMessage(event))
    } catch {
      unsubscribe()
    }
  })

  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`)
    } catch {
      clearInterval(heartbeat)
      unsubscribe()
    }
  }, HEARTBEAT_INTERVAL_MS)

  const cleanup = () => {
    clearInterval(heartbeat)
    unsubscribe()
  }

  req.on("close", cleanup)
  req.on("error", cleanup)
}
