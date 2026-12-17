export type StoreResolutionFailureKind =
  | "not_found"
  | "suspended"
  | "rate_limited"
  | "transient"

export class StoreNotFoundError extends Error {
  readonly status: number
  readonly reason: "not_found" | "suspended"

  constructor(
    message = "Loja não encontrada.",
    status = 404,
    reason: "not_found" | "suspended" = "not_found"
  ) {
    super(message)
    this.name = "StoreNotFoundError"
    this.status = status
    this.reason = reason
  }
}

export class StoreTransientError extends Error {
  readonly status: number
  readonly reason: "rate_limited" | "transient"

  constructor(
    message = "Serviço temporariamente ocupado. Tente novamente.",
    status = 503,
    reason: "rate_limited" | "transient" = "transient"
  ) {
    super(message)
    this.name = "StoreTransientError"
    this.status = status
    this.reason = reason
  }
}

export function classifyStoreResolutionError(
  error: unknown
): StoreResolutionFailureKind {
  if (error instanceof StoreNotFoundError) {
    return error.reason
  }
  if (error instanceof StoreTransientError) {
    return error.reason
  }

  const candidate = error as { status?: number; message?: string } | undefined
  const status = candidate?.status

  if (status === 404) return "not_found"
  if (status === 403) return "suspended"
  if (status === 429) return "rate_limited"

  const msg = (candidate?.message || "").toLowerCase()
  if (
    msg.includes("nao encontrada") ||
    msg.includes("não encontrada") ||
    msg.includes("not found") ||
    msg.includes("suspensa") ||
    msg.includes("tema ativo")
  ) {
    return status === 403 ? "suspended" : "not_found"
  }

  return "transient"
}
