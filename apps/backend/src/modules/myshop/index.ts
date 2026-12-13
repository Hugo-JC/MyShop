import { Module } from "@medusajs/framework/utils"
import MyshopModuleService from "./service"

export const MYSHOP_MODULE = "myshop"

export default Module(MYSHOP_MODULE, {
  service: MyshopModuleService,
})
