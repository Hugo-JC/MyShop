import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getPublicJwks } from "../../../../lib/mcp/crypto"

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const jwks = await getPublicJwks()
  res.setHeader("Cache-Control", "public, max-age=300")
  return res.status(200).json(jwks)
}
