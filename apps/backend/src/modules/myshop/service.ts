import { MedusaService } from "@medusajs/framework/utils"
import MyshopStore from "./models/myshop-store"
import StoreDomain from "./models/store-domain"
import ThemeInstallation from "./models/theme-installation"
import ThemePublication from "./models/theme-publication"
import ThemeRelease from "./models/theme-release"

class MyshopModuleService extends MedusaService({
  MyshopStore,
  StoreDomain,
  ThemeRelease,
  ThemeInstallation,
  ThemePublication,
}) {}

export default MyshopModuleService
