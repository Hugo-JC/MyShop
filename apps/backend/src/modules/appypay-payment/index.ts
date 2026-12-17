import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import {
  AppyPayGpoProviderService,
  AppyPayRefProviderService,
} from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [AppyPayGpoProviderService, AppyPayRefProviderService],
})
