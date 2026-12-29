export type CircuitState = "closed" | "open" | "half-open"

export type CircuitBreakerOptions = {
  failureThreshold?: number
  cooldownMs?: number
  name: string
}

/**
 * Lightweight in-process circuit breaker to prevent repeated timeout stalls
 * when an external dependency (Trigger.dev, Cloudflare, storefront revalidate)
 * is temporarily unreachable.
 */
export class CircuitBreaker {
  private readonly name: string
  private readonly failureThreshold: number
  private readonly cooldownMs: number
  private failures = 0
  private openedAt = 0
  private state: CircuitState = "closed"
  private totalTrips = 0

  constructor(options: CircuitBreakerOptions) {
    this.name = options.name
    this.failureThreshold = Math.max(1, options.failureThreshold ?? 3)
    this.cooldownMs = Math.max(1000, options.cooldownMs ?? 20_000)
  }

  canAttempt(now = Date.now()): boolean {
    if (this.state === "closed") {
      return true
    }
    if (this.state === "open" && now - this.openedAt >= this.cooldownMs) {
      this.state = "half-open"
      return true
    }
    return this.state === "half-open"
  }

  recordSuccess(): void {
    this.failures = 0
    this.openedAt = 0
    this.state = "closed"
  }

  recordFailure(now = Date.now()): void {
    this.failures += 1
    if (this.state === "half-open" || this.failures >= this.failureThreshold) {
      if (this.state !== "open") {
        this.totalTrips += 1
      }
      this.state = "open"
      this.openedAt = now
    }
  }

  getSnapshot(now = Date.now()) {
    const remainingCooldownMs =
      this.state === "open"
        ? Math.max(0, this.cooldownMs - (now - this.openedAt))
        : 0
    return {
      name: this.name,
      state:
        this.state === "open" && remainingCooldownMs === 0
          ? ("half-open" as CircuitState)
          : this.state,
      failures: this.failures,
      totalTrips: this.totalTrips,
      remainingCooldownMs,
    }
  }
}

const inFlightRequests = new Map<string, Promise<unknown>>()

/**
 * Coalesces concurrent identical async calls under a single in-flight promise
 * to prevent cache stampedes (thundering herd) against Postgres or Redis.
 */
export async function withSingleflight<T>(
  key: string,
  loader: () => Promise<T>
): Promise<T> {
  const existing = inFlightRequests.get(key) as Promise<T> | undefined
  if (existing) {
    return existing
  }

  const promise = Promise.resolve()
    .then(loader)
    .finally(() => {
      if (inFlightRequests.get(key) === promise) {
        inFlightRequests.delete(key)
      }
    })

  inFlightRequests.set(key, promise)
  return promise
}

export function getSingleflightInFlightCount(): number {
  return inFlightRequests.size
}

/**
 * Executes fetch with an enforced AbortController timeout.
 */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 3500
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}
