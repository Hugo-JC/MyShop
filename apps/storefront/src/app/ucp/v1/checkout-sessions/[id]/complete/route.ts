import { CHECKOUT_MODE } from "@lib/checkout-config"
import { completeCheckout } from "@lib/ucp/operations"
import { toResponse } from "@lib/ucp/ucp"
import { NextResponse } from "next/server"

export const POST = async (
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  if (CHECKOUT_MODE !== "full") {
    return NextResponse.json(
      {
        error: "checkout_temporarily_disabled",
        message:
          "O checkout direto está temporariamente desativado. Utilize o checkout simplificado via WhatsApp.",
      },
      { status: 503 }
    )
  }

  return toResponse(await completeCheckout(request, (await params).id))
}
