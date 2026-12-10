import { model } from "@medusajs/framework/utils"
import WishlistItem from "./wishlist-item"

const Wishlist = model.define("wishlist", {
  id: model.id().primaryKey(),
  customer_id: model.text().nullable(),
  guest_token_hash: model.text().nullable(),
  store_id: model.text().nullable(),
  sales_channel_id: model.text().nullable(),
  last_synced_at: model.dateTime().nullable(),
  items: model.hasMany(() => WishlistItem, {
    mappedBy: "wishlist",
  }),
})

export default Wishlist
