import crypto from "node:crypto"
import { EventEmitter } from "node:events"
import type Redis from "ioredis"
import { getBackendEnv } from "./env"
import { createRedisSubscriberClient, getSharedRedisClient } from "./redis-pool"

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

const MAX_RECENT_IDS = 1000
const MAX_BUFFER_EVENTS_PER_STORE = 50
const MAX_BUFFER_STORES = 200
const MAX_SSE_CONNECTIONS_PER_STORE = 20
const MAX_SSE_CONNECTIONS_PER_USER = 8

const localEmitter = new EventEmitter()
localEmitter.setMaxListeners(500)

const recentEventIds = new Set<string>()
const recentIdOrder: string[] = []
const storeReplayBuffers = new Map<string, StoreInvalidationEvent[]>()
const activeStoreConnections = new Map<string, number>()
const activeUserConnections = new Map<string, number>()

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

function appendToReplayBuffer(event: StoreInvalidationEvent): void {
  const storeId = event.storeId.trim()
  if (!storeId) return

  let buffer = storeReplayBuffers.get(storeId)
  if (buffer) {
    // Refresh store LRU order
    storeReplayBuffers.delete(storeId)
  } else {
    if (storeReplayBuffers.size >= MAX_BUFFER_STORES) {
      const oldestStore = storeReplayBuffers.keys().next().value
      if (oldestStore) storeReplayBuffers.delete(oldestStore)
    }
    buffer = []
  }

  buffer.push(event)
  if (buffer.length > MAX_BUFFER_EVENTS_PER_STORE) {
    buffer.splice(0, buffer.length - MAX_BUFFER_EVENTS_PER_STORE)
  }
  storeReplayBuffers.set(storeId, buffer)
}

/**
 * Returns events strictly after `lastEventId` for the given store when found
 * in the bounded ring buffer. Returns [] if unknown or evicted so reconnects
 * never dump stale history blindly.
 */
export function getStoreEventsSince(
  storeId: string,
  lastEventId?: string | null
): StoreInvalidationEvent[] {
  const cleanStoreId = storeId.trim()
  const cleanLastId = lastEventId?.trim()
  if (!cleanStoreId || !cleanLastId) {
    return []
  }
  const buffer = storeReplayBuffers.get(cleanStoreId)
  if (!buffer || buffer.length === 0) {
    return []
  }
  const index = buffer.findIndex((event) => event.id === cleanLastId)
  if (index === -1 || index >= buffer.length - 1) {
    return []
  }
  return buffer.slice(index + 1)
}

/**
 * Enforces bounded SSE connection counts per store and per user to protect
 * Node sockets and file descriptors from runaway tabs or reconnect storms.
 */
export function acquireSseConnectionSlot(
  storeId: string,
  userId: string
): (() => void) | null {
  const storeCount = activeStoreConnections.get(storeId) ?? 0
  const userCount = activeUserConnections.get(userId) ?? 0
  if (
    storeCount >= MAX_SSE_CONNECTIONS_PER_STORE ||
    userCount >= MAX_SSE_CONNECTIONS_PER_USER
  ) {
    return null
  }

  activeStoreConnections.set(storeId, storeCount + 1)
  activeUserConnections.set(userId, userCount + 1)

  let released = false
  return () => {
    if (released) return
    released = true

    const nextStore = (activeStoreConnections.get(storeId) ?? 1) - 1
    if (nextStore <= 0) {
      activeStoreConnections.delete(storeId)
    } else {
      activeStoreConnections.set(storeId, nextStore)
    }

    const nextUser = (activeUserConnections.get(userId) ?? 1) - 1
    if (nextUser <= 0) {
      activeUserConnections.delete(userId)
    } else {
      activeUserConnections.set(userId, nextUser)
    }
  }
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

let redisRetryAfter = 0
const REDIS_BRIDGE_RETRY_COOLDOWN_MS = 15_000

function ensureRedisBridge(): void {
  const env = getBackendEnv()
  // Pub/Sub does NOT require Lua scripting support; only require REDIS_URL.
  if (!env.REDIS_URL?.trim()) {
    return
  }

  if (!subClient && !redisSubscribed) {
    if (Date.now() < redisRetryAfter) {
      return
    }
    const candidate = createRedisSubscriberClient()
    if (!candidate) {
      redisRetryAfter = Date.now() + REDIS_BRIDGE_RETRY_COOLDOWN_MS
      return
    }
    subClient = candidate
    candidate.on("error", () => {
      // non-fatal; local emitter continues serving
    })
    candidate.on("pmessage", (_pattern, _channel, rawMessage) => {
      try {
        const parsed = JSON.parse(rawMessage) as StoreInvalidationEvent
        if (
          parsed?.id &&
          parsed?.storeId &&
          STORE_EVENT_TYPES.includes(parsed.type) &&
          recordSeenEventId(parsed.id)
        ) {
          appendToReplayBuffer(parsed)
          localEmitter.emit(getStoreEventChannel(parsed.storeId), parsed)
        }
      } catch {
        // ignore malformed messages
      }
    })
    redisSubscribed = true
    void candidate.psubscribe("myshop:events:*").catch(() => {
      redisSubscribed = false
      redisRetryAfter = Date.now() + REDIS_BRIDGE_RETRY_COOLDOWN_MS
      if (subClient === candidate) {
        subClient = null
      }
      try {
        candidate.disconnect()
      } catch {
        // best-effort cleanup
      }
    })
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

  appendToReplayBuffer(event)
  localEmitter.emit(getStoreEventChannel(event.storeId), event)

  ensureRedisBridge()
  const pubClient = getSharedRedisClient()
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

export function getRealtimeHealthStats() {
  let totalStoreConnections = 0
  for (const count of activeStoreConnections.values()) {
    totalStoreConnections += count
  }
  return {
    activeConnections: totalStoreConnections,
    activeStores: activeStoreConnections.size,
    bufferedStores: storeReplayBuffers.size,
    redisSubscribed,
  }
}

export function resetRealtimeEventsForTests(): void {
  localEmitter.removeAllListeners()
  recentEventIds.clear()
  recentIdOrder.length = 0
  storeReplayBuffers.clear()
  activeStoreConnections.clear()
  activeUserConnections.clear()
}
