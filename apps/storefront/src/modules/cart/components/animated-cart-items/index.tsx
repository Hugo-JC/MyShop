"use client"

import { sortCartItemsNewestFirst } from "@lib/util/cart-events"
import { HttpTypes } from "@medusajs/types"
import Item from "@modules/cart/components/item"
import { Table } from "@modules/common/components/ui"
import { AnimatePresence } from "framer-motion"
import { useMemo } from "react"

type AnimatedCartItemsProps = {
  items: HttpTypes.StoreCartLineItem[]
  currencyCode: string
  type?: "full" | "preview"
}

const AnimatedCartItems = ({
  items,
  currencyCode,
  type = "full",
}: AnimatedCartItemsProps) => {
  const sortedItems = useMemo(() => sortCartItemsNewestFirst(items), [items])

  return (
    <Table.Body>
      <AnimatePresence initial={false}>
        {sortedItems.map((item) => (
          <Item
            key={item.id}
            item={item}
            type={type}
            currencyCode={currencyCode}
          />
        ))}
      </AnimatePresence>
    </Table.Body>
  )
}

export default AnimatedCartItems
