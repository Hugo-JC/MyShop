import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { getCacheHealthStats } from "../../../../lib/cache"
import { getQueueHealthSummary, retryFailedJobs } from "../../../../lib/queue"
import { getRateLimitStats } from "../../../../lib/security"
import { RetryQueueSchema } from "../middlewares"

export async function GET(
  _req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const [cache, rateLimit, queue] = await Promise.all([
    Promise.resolve(getCacheHealthStats()),
    Promise.resolve(getRateLimitStats()),
    getQueueHealthSummary(),
  ])

  return res.status(200).json({
    cache,
    rate_limit: rateLimit,
    queue,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<RetryQueueSchema>,
  res: MedusaResponse
) {
  const { queue } = req.validatedBody
  const retried = await retryFailedJobs(queue)

  return res.status(200).json({
    queue,
    retried,
  })
}
