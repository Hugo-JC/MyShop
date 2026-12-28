import crypto from "node:crypto"
import { EventEmitter } from "node:events"
import Redis from "ioredis"
import { getBackendEnv } from "./env"

export const STORE_EVENT_TYPES = [
  "product.created",
  "product.updated",
  "product.deleted",
  "inventory.updated",
  "order.placed",
  "order.updated",
  "theme.published",
  "price_list.updated",
] as const

export type StoreEventType = (typeof STORE_EVENT_TYPES)[number]

export type StoreInvalidationEvent = {
  id: string
  storeId: string
  type: StoreEventType
  entityId?: string
  timestamp: string
}

const MAX_RECENT_IDS = 500
const localEmitter = new EventEmitter()
localEmitter.setMaxListeners(200)
const recentEventIds = new Set<string>()
const recentIdOrder: string[] = []

let pubClient: Redis | null = null
let subClient: Redis | null = null
let redisSubscribed = false

function recordSeenEventId(id: string): boolean {
  if (recentEventIds.has(id)) {
    return false
  }
  recentEventIds.add(id)
  recentIdOrder.push(id)
  if (recentIdOrder.length > MAX_RECENT_IDS) {
    const oldest = recentIdOrder.shift()
    if (oldest) recentEventIds.delete(oldest)
  }
  return true
}

export function getStoreEventChannel(storeId: string): string {
  return `myshop:events:${storeId.trim()}`
}

export function createStoreEvent(input: {
  storeId: string
  type: StoreEventType
  entityId?: string
  id?: string
}): StoreInvalidationEvent {
  return {
    id: input.id || crypto.randomUUID(),
    storeId: input.storeId.trim(),
    type: input.type,
    ...(input.entityId ? { entityId: input.entityId.trim() } : {}),
    timestamp: new Date().toISOString(),
  }
}

export function formatSseMessage(event: StoreInvalidationEvent): string {
  const payload = JSON.stringify({
    id: event.id,
    storeId: event.storeId,
    type: event.type,
    ...(event.entityId ? { entityId: event.entityId } : {}),
    timestamp: event.timestamp,
  })
  return `id: ${event.id}\nevent: ${event.type}\ndata: ${payload}\n\n`
}

function ensureRedisBridge(): void {
  const env = getBackendEnv()
  if (env.REDIS_SUPPORTS_LUA !== "true" || !env.REDIS_URL) {
    return
  }
  if (!pubClient) {
    try {
      pubClient = new Redis(env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
      })
      pubClient.on("error", () => {
        // non-fatal; local emitter continues serving
      })
    } catch {
      pubClient = null
    }
  }
  if (!subClient && !redisSubscribed) {
    try {
      subClient = new Redis(env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
      })
      subClient.on("error", () => {
        // non-fatal; local emitter continues serving
      })
      subClient.on("pmessage", (_pattern, _channel, rawMessage) => {
        try {
          const parsed = JSON.parse(rawMessage) as StoreInvalidationEvent
          if (
            parsed?.id &&
            parsed?.storeId &&
            STORE_EVENT_TYPES.includes(parsed.type) &&
            recordSeenEventId(parsed.id)
          ) {
            localEmitter.emit(getStoreEventChannel(parsed.storeId), parsed)
          }
        } catch {
          // ignore malformed messages
        }
      })
      redisSubscribed = true
      void subClient.psubscribe("myshop:events:*").catch(() => {
        redisSubscribed = false
      })
    } catch {
      subClient = null
      redisSubscribed = false
    }
  }
}

export function publishStoreEvent(input: {
  storeId: string
  type: StoreEventType
  entityId?: string
  id?: string
}): StoreInvalidationEvent | null {
  if (!input.storeId?.trim()) {
    return null
  }
  const event = createStoreEvent(input)
  if (!recordSeenEventId(event.id)) {
    return event
  }

  localEmitter.emit(getStoreEventChannel(event.storeId), event)

  ensureRedisBridge()
  if (pubClient) {
    void pubClient
      .publish(getStoreEventChannel(event.storeId), JSON.stringify(event))
      .catch(() => {
        // local emitter already delivered within this node
      })
  }
  return event
}

export function subscribeStoreEvents(
  storeId: string,
  handler: (event: StoreInvalidationEvent) => void
): () => void {
  const cleanStoreId = storeId.trim()
  if (!cleanStoreId) {
    return () => undefined
  }
  ensureRedisBridge()
  const channel = getStoreEventChannel(cleanStoreId)
  localEmitter.on(channel, handler)
  return () => {
    localEmitter.off(channel, handler)
  }
}

export function resetRealtimeEventsForTests(): void {
  localEmitter.removeAllListeners()
  recentEventIds.clear()
  recentIdOrder.length = 0
}
