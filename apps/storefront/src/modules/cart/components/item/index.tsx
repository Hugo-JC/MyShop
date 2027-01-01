"use client"

import { updateLineItem } from "@lib/data/cart"
import { CART_EASE_OUT, notifyCartUpdated } from "@lib/util/cart-events"
import { HttpTypes } from "@medusajs/types"
import CartItemSelect from "@modules/cart/components/cart-item-select"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LineItemUnitPrice from "@modules/common/components/line-item-unit-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Table, Text, clx } from "@modules/common/components/ui"
import Spinner from "@modules/common/icons/spinner"
import Thumbnail from "@modules/products/components/thumbnail"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { useRouter } from "next/navigation"
import { useState } from "react"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  type?: "full" | "preview"
  currencyCode: string
}

const Item = ({ item, type = "full", currencyCode }: ItemProps) => {
  const prefersReducedMotion = useReducedMotion()
  const [updating, setUpdating] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const changeQuantity = async (quantity: number) => {
    setError(null)
    setUpdating(true)

    const delta = quantity - item.quantity

    await updateLineItem({
      lineId: item.id,
      quantity,
    })
      .then((cart) => {
        notifyCartUpdated({
          cart: cart ?? undefined,
          action: "update",
          delta,
          lineId: item.id,
          itemTitle: item.product_title ?? item.title,
        })
        router.refresh()
      })
      .catch((err) => {
        setError(err.message)
      })
      .finally(() => {
        setUpdating(false)
      })
  }

  // TODO: Update this to grab the actual max inventory
  const maxQtyFromInventory = 10
  const maxQuantity = item.variant?.manage_inventory ? 10 : maxQtyFromInventory

  return (
    <motion.tr
      layout="position"
      initial={
        prefersReducedMotion ? false : { opacity: 0, y: -8, scale: 0.99 }
      }
      animate={{
        opacity: isRemoving ? 0.38 : updating ? 0.72 : 1,
        x: isRemoving && !prefersReducedMotion ? -14 : 0,
        y: 0,
        scale: isRemoving && !prefersReducedMotion ? 0.985 : 1,
      }}
      exit={
        prefersReducedMotion
          ? { opacity: 0 }
          : {
              opacity: 0,
              x: 24,
              scale: 0.97,
              transition: { duration: 0.2, ease: "easeIn" },
            }
      }
      transition={{ duration: 0.22, ease: CART_EASE_OUT }}
      className="w-full border-b transition-colors hover:bg-gray-50"
      data-testid="product-row"
      data-removing={isRemoving ? "true" : "false"}
      data-updating={updating ? "true" : "false"}
    >
      <Table.Cell className="!pl-0 p-4 w-24">
        <LocalizedClientLink
          href={`/products/${item.product_handle}`}
          className={clx("flex", {
            "w-16": type === "preview",
            "small:w-24 w-12": type === "full",
          })}
        >
          <Thumbnail
            thumbnail={item.thumbnail}
            images={item.variant?.product?.images}
            size="square"
          />
        </LocalizedClientLink>
      </Table.Cell>

      <Table.Cell className="text-left">
        <Text
          className="txt-medium-plus text-ui-fg-base"
          data-testid="product-title"
        >
          {item.product_title}
        </Text>
        <LineItemOptions variant={item.variant} data-testid="product-variant" />
      </Table.Cell>

      {type === "full" && (
        <Table.Cell>
          <div className="flex gap-2 items-center w-28">
            <DeleteButton
              id={item.id}
              itemTitle={item.product_title ?? item.title}
              quantity={item.quantity}
              onDeleteStart={() => setIsRemoving(true)}
              onDeleteError={() => setIsRemoving(false)}
              data-testid="product-delete-button"
            />
            <CartItemSelect
              value={item.quantity}
              disabled={updating || isRemoving}
              onChange={(value) => changeQuantity(parseInt(value.target.value))}
              className="w-14 h-10 p-4 disabled:opacity-60"
              data-testid="product-select-button"
            >
              {/* TODO: Update this with the v2 way of managing inventory */}
              {Array.from(
                {
                  length: Math.min(maxQuantity, 10),
                },
                (_, i) => (
                  <option value={i + 1} key={i}>
                    {i + 1}
                  </option>
                )
              )}
            </CartItemSelect>
            <AnimatePresence initial={false}>
              {updating && (
                <motion.span
                  key="item-spinner"
                  initial={
                    prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }
                  }
                  animate={{ opacity: 1, scale: 1 }}
                  exit={
                    prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }
                  }
                  transition={{ duration: 0.14, ease: CART_EASE_OUT }}
                  className="inline-flex items-center justify-center"
                >
                  <Spinner />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <ErrorMessage error={error} data-testid="product-error-message" />
        </Table.Cell>
      )}

      {type === "full" && (
        <Table.Cell className="hidden small:table-cell">
          <LineItemUnitPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </Table.Cell>
      )}

      <Table.Cell className="!pr-0">
        <span
          className={clx("!pr-0", {
            "flex flex-col items-end h-full justify-center": type === "preview",
          })}
        >
          {type === "preview" && (
            <span className="flex gap-x-1 ">
              <Text className="text-ui-fg-muted">{item.quantity}x </Text>
              <LineItemUnitPrice
                item={item}
                style="tight"
                currencyCode={currencyCode}
              />
            </span>
          )}
          <motion.span
            key={`line-price-${item.quantity}-${item.total ?? ""}`}
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0.45, y: -3, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.18, ease: CART_EASE_OUT }}
            className="inline-flex justify-end tabular-nums"
          >
            <LineItemPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
            />
          </motion.span>
        </span>
      </Table.Cell>
    </motion.tr>
  )
}

export default Item
