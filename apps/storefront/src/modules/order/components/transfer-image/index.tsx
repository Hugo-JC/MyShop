import { CheckCircleSolid } from "@medusajs/icons"

const TransferImage = () => {
  return (
    <div className="w-full flex items-center justify-start py-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-ui-bg-subtle border border-ui-border-base">
        <CheckCircleSolid className="text-ui-fg-interactive" />
      </div>
    </div>
  )
}

export default TransferImage
