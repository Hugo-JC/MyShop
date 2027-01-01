import { MedusaError } from "@medusajs/framework/utils"
import { CircuitBreaker, fetchWithTimeout } from "./circuit-breaker"
import { getBackendEnv } from "./env"
import { captureBackendException } from "./observability"
import { enqueueBackgroundJob, type QueueName } from "./queue"

const triggerBreaker = new CircuitBreaker({
  name: "trigger.dev",
  failureThreshold: 3,
  cooldownMs: 30_000,
})

export function getTriggerBreakerSnapshot() {
  return triggerBreaker.getSnapshot()
}

export type TriggerTaskId =
  | "order-auto-complete-notify"
  | "whatsapp-order-notify"
  | "catalog-search-reconcile"
  | "domain-kv-sync"

type TriggerTaskConfig = {
  taskId: TriggerTaskId
  fallbackQueue: QueueName
  timeoutMs: number
}

const TRIGGER_TASK_ALLOWLIST: Record<TriggerTaskId, TriggerTaskConfig> = {
  "order-auto-complete-notify": {
    taskId: "order-auto-complete-notify",
    fallbackQueue: "cart-recovery",
    timeoutMs: 4500,
  },
  "whatsapp-order-notify": {
    taskId: "whatsapp-order-notify",
    fallbackQueue: "cart-recovery",
    timeoutMs: 4500,
  },
  "catalog-search-reconcile": {
    taskId: "catalog-search-reconcile",
    fallbackQueue: "theme-snapshots",
    timeoutMs: 4500,
  },
  "domain-kv-sync": {
    taskId: "domain-kv-sync",
    fallbackQueue: "theme-snapshots",
    timeoutMs: 4500,
  },
}

const DEFAULT_TRIGGER_API_URL = "https://api.trigger.dev"

export function isTriggerTaskId(value: string): value is TriggerTaskId {
  return Object.prototype.hasOwnProperty.call(TRIGGER_TASK_ALLOWLIST, value)
}

export function resolveTriggerTaskConfig(
  taskId: string
): TriggerTaskConfig | null {
  if (!isTriggerTaskId(taskId)) {
    return null
  }
  return TRIGGER_TASK_ALLOWLIST[taskId]
}

export function normalizeTriggerApiUrl(rawUrl?: string | null): string | null {
  const candidate = rawUrl?.trim() || DEFAULT_TRIGGER_API_URL
  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    return null
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null
  }
  const hostname = parsed.hostname.toLowerCase()
  if (
    hostname === "169.254.169.254" ||
    hostname === "metadata.google.internal" ||
    !hostname
  ) {
    return null
  }
  return candidate.replace(/\/+$/, "")
}

export type DurableJobDispatchResult = {
  id: string
  driver: "trigger.dev" | "bullmq" | "in-process"
  taskId: TriggerTaskId
  degraded: boolean
}

export async function dispatchDurableJob(
  taskId: TriggerTaskId,
  payload: Record<string, unknown>,
  options: { idempotencyKey?: string } = {}
): Promise<DurableJobDispatchResult> {
  const config = resolveTriggerTaskConfig(taskId)
  if (!config) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unsupported durable task: ${String(taskId)}`
    )
  }

  const env = getBackendEnv()
  const secretKey = env.TRIGGER_SECRET_KEY?.trim()
  const apiUrl = normalizeTriggerApiUrl(env.TRIGGER_API_URL)

  if (secretKey && apiUrl && triggerBreaker.canAttempt()) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secretKey}`,
      }
      if (options.idempotencyKey?.trim()) {
        headers["Idempotency-Key"] = options.idempotencyKey.trim().slice(0, 128)
      }

      const response = await fetchWithTimeout(
        `${apiUrl}/api/v1/tasks/${config.taskId}/trigger`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ payload }),
        },
        config.timeoutMs
      )

      if (response.ok) {
        triggerBreaker.recordSuccess()
        const data = (await response.json().catch(() => ({}))) as { id?: string }
        return {
          id: data.id || `${config.taskId}_${Date.now()}`,
          driver: "trigger.dev",
          taskId: config.taskId,
          degraded: false,
        }
      }

      if (response.status >= 500) {
        triggerBreaker.recordFailure()
      }

      await captureBackendException(
        new Error(`Trigger.dev dispatch returned HTTP ${response.status}`),
        {
          area: "trigger-jobs",
          extra: { taskId: config.taskId, status: response.status },
        }
      )
    } catch (error) {
      triggerBreaker.recordFailure()
      await captureBackendException(error, {
        area: "trigger-jobs",
        extra: { taskId: config.taskId },
      })
    }
  }

  const fallback = await enqueueBackgroundJob(
    config.fallbackQueue,
    config.taskId,
    payload
  )
  return {
    id: fallback.id,
    driver: fallback.driver,
    taskId: config.taskId,
    degraded: Boolean(secretKey && apiUrl),
  }
}
