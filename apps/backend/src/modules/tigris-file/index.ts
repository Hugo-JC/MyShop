import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import TigrisFileProviderService from "./service"

export default ModuleProvider(Modules.FILE, {
  services: [TigrisFileProviderService],
})
