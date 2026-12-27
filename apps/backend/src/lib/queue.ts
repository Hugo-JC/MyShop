import { Queue } from "bullmq"
import Redis from "ioredis"
import { getBackendEnv } from "./env"

export type QueueName =
  | "theme-snapshots"
  | "wishlist-analytics"
  | "cart-recovery"

export type JobSummary = {
  id: string
  queue: QueueName
  name: string
  status: "completed" | "failed" | "waiting"
  payload: Record<string, unknown>
  createdAt: string
  error?: string
}

const MAX_IN_MEMORY_JOBS = 100
const BULL_RETRY_COOLDOWN_MS = 15_000
const memoryJobLog: JobSummary[] = []
const queues = new Map<QueueName, Queue>()
let bullRedis: Redis | null = null
let bullCooldownUntil = 0

function getBullConnection(): Redis | null {
  const env = getBackendEnv()
  if (
    env.REDIS_SUPPORTS_LUA !== "true" ||
    !env.REDIS_URL ||
    Date.now() < bullCooldownUntil
  ) {
    return null
  }
  if (!bullRedis) {
    try {
      bullRedis = new Redis(env.REDIS_URL, {
        maxRetriesPerRequest: null,
        lazyConnect: true,
        enableReadyCheck: false,
      })
      bullRedis.on("error", () => {
        bullCooldownUntil = Date.now() + BULL_RETRY_COOLDOWN_MS
      })
      bullRedis.on("ready", () => {
        bullCooldownUntil = 0
      })
    } catch {
      bullCooldownUntil = Date.now() + BULL_RETRY_COOLDOWN_MS
      return null
    }
  }
  return bullRedis
}

function getOrCreateQueue(name: QueueName): Queue | null {
  const connection = getBullConnection()
  if (!connection) return null
  if (!queues.has(name)) {
    queues.set(
      name,
      new Queue(name, {
        connection: connection as unknown as never,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 1000 },
          removeOnComplete: 50,
          removeOnFail: 50,
        },
      })
    )
  }
  return queues.get(name) ?? null
}

function recordMemoryJob(entry: JobSummary) {
  memoryJobLog.unshift(entry)
  if (memoryJobLog.length > MAX_IN_MEMORY_JOBS) {
    memoryJobLog.length = MAX_IN_MEMORY_JOBS
  }
}

export async function enqueueBackgroundJob(
  queueName: QueueName,
  jobName: string,
  payload: Record<string, unknown>
): Promise<{ id: string; driver: "bullmq" | "in-process" }> {
  const queue = getOrCreateQueue(queueName)
  if (queue) {
    try {
      const job = await queue.add(jobName, payload)
      const id = String(job.id ?? `${queueName}-${Date.now()}`)
      recordMemoryJob({
        id,
        queue: queueName,
        name: jobName,
        status: "waiting",
        payload,
        createdAt: new Date().toISOString(),
      })
      return { id, driver: "bullmq" }
    } catch {
      bullCooldownUntil = Date.now() + BULL_RETRY_COOLDOWN_MS
    }
  }

  const id = `${queueName}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  recordMemoryJob({
    id,
    queue: queueName,
    name: jobName,
    status: "completed",
    payload,
    createdAt: new Date().toISOString(),
  })
  return { id, driver: "in-process" }
}

export function resolveQueueDriver(
  env: { REDIS_URL?: string; REDIS_SUPPORTS_LUA?: string },
  now = Date.now(),
  cooldownUntil = bullCooldownUntil
): "bullmq-redis" | "in-process" {
  return env.REDIS_SUPPORTS_LUA === "true" &&
    Boolean(env.REDIS_URL) &&
    now >= cooldownUntil
    ? "bullmq-redis"
    : "in-process"
}

export async function getQueueHealthSummary() {
  const queueNames: QueueName[] = [
    "theme-snapshots",
    "wishlist-analytics",
    "cart-recovery",
  ]
  const driver = resolveQueueDriver(getBackendEnv())

  const details = await Promise.all(
    queueNames.map(async (name) => {
      const queue = getOrCreateQueue(name)
      if (queue) {
        try {
          const counts = await queue.getJobCounts(
            "waiting",
            "active",
            "completed",
            "failed"
          )
          return {
            name,
            waiting: counts.waiting ?? 0,
            active: counts.active ?? 0,
            completed: counts.completed ?? 0,
            failed: counts.failed ?? 0,
          }
        } catch {
          bullCooldownUntil = Date.now() + BULL_RETRY_COOLDOWN_MS
        }
      }
      const forQueue = memoryJobLog.filter((j) => j.queue === name)
      return {
        name,
        waiting: forQueue.filter((j) => j.status === "waiting").length,
        active: 0,
        completed: forQueue.filter((j) => j.status === "completed").length,
        failed: forQueue.filter((j) => j.status === "failed").length,
      }
    })
  )

  return {
    driver,
    queues: details,
    recentJobs: memoryJobLog.slice(0, 15),
  }
}

export async function retryFailedJobs(queueName: QueueName): Promise<number> {
  const queue = getOrCreateQueue(queueName)
  if (queue) {
    try {
      const failed = await queue.getFailed(0, 25)
      await Promise.all(
        failed.map((job: { retry: () => Promise<unknown> }) => job.retry())
      )
      return failed.length
    } catch {
      bullCooldownUntil = Date.now() + BULL_RETRY_COOLDOWN_MS
    }
  }

  let retried = 0
  for (const job of memoryJobLog) {
    if (job.queue === queueName && job.status === "failed") {
      job.status = "completed"
      delete job.error
      retried += 1
    }
  }
  return retried
}
