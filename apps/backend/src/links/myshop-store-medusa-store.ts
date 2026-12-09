import { defineLink } from "@medusajs/framework/utils"
import StoreModule from "@medusajs/medusa/store"
import MyshopModule from "../modules/myshop"

export default defineLink(
  MyshopModule.linkable.myshopStore,
  StoreModule.linkable.store
)
