"use client"

import {
  acceptTransferRequest,
  declineTransferRequest,
} from "@lib/data/orders"
import { Button, Text } from "@modules/common/components/ui"
import { useState } from "react"

type TransferActionsProps = {
  id: string
  token: string
}

const TransferActions = ({ id, token }: TransferActionsProps) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [status, setStatus] = useState<{
    accept: "idle" | "pending" | "success" | "error"
    decline: "idle" | "pending" | "success" | "error"
  }>({
    accept: "idle",
    decline: "idle",
  })

  const acceptTransfer = async () => {
    setStatus({ ...status, accept: "pending" })
    setErrorMessage(null)

    const { success, error } = await acceptTransferRequest(id, token)

    if (error) setErrorMessage(error)
    setStatus({ ...status, accept: success ? "success" : "error" })
  }

  const declineTransfer = async () => {
    setStatus({ ...status, decline: "pending" })
    setErrorMessage(null)

    const { success, error } = await declineTransferRequest(id, token)

    if (error) setErrorMessage(error)
    setStatus({ ...status, decline: success ? "success" : "error" })
  }

  return (
    <div className="flex flex-col gap-y-4">
      {status?.accept === "success" && (
        <Text className="text-emerald-500">
          Order transferred successfully!
        </Text>
      )}
      {status?.decline === "success" && (
        <Text className="text-emerald-500">
          Order transfer declined successfully!
        </Text>
      )}
      {status?.accept !== "success" && status?.decline !== "success" && (
        <div className="flex gap-x-4">
          <Button
            size="large"
            onClick={acceptTransfer}
            disabled={
              status?.accept === "pending" || status?.decline === "pending"
            }
          >
            Accept transfer
          </Button>
          <Button
            size="large"
            variant="secondary"
            onClick={declineTransfer}
            disabled={
              status?.accept === "pending" || status?.decline === "pending"
            }
          >
            Decline transfer
          </Button>
        </div>
      )}
      {errorMessage && <Text className="text-red-500">{errorMessage}</Text>}
    </div>
  )
}

export default TransferActions
