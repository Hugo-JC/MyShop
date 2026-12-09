import { defineLink } from "@medusajs/framework/utils"
import SalesChannelModule from "@medusajs/medusa/sales-channel"
import MyshopModule from "../modules/myshop"

export default defineLink(
  MyshopModule.linkable.myshopStore,
  SalesChannelModule.linkable.salesChannel
)
