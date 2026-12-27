import { defineLink } from "@medusajs/framework/utils"
import CustomerModule from "@medusajs/medusa/customer"
import MyshopModule from "../modules/myshop"

/** Each customer group belongs to the store whose admin created it. */
export default defineLink(
  { linkable: MyshopModule.linkable.myshopStore, isList: true },
  CustomerModule.linkable.customerGroup
)
