import { defineLink } from "@medusajs/framework/utils"
import CustomerModule from "@medusajs/medusa/customer"
import MyshopModule from "../modules/myshop"

/**
 * Which MyShop stores a customer belongs to. A customer is linked to a store
 * when they register on its storefront, place an order there or are created
 * from its admin. A person who buys in two stores is linked to both.
 */
export default defineLink(
  { linkable: MyshopModule.linkable.myshopStore, isList: true },
  { linkable: CustomerModule.linkable.customer, isList: true }
)
