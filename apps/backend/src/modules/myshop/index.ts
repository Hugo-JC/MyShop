import { Module } from "@medusajs/framework/utils"
import seedThemesLoader from "./loaders/seed-themes"
import MyshopModuleService from "./service"

export const MYSHOP_MODULE = "myshop"

export default Module(MYSHOP_MODULE, {
  service: MyshopModuleService,
  loaders: [seedThemesLoader],
})
