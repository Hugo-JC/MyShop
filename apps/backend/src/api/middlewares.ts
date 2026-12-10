import { configureStoreSearch, defineMiddlewares } from "@medusajs/framework/http"
import { adminMyshopMiddlewares } from "./admin/myshop/middlewares"
import { adminMystoreMiddlewares } from "./admin/mystore/middlewares"
import { storeMyshopMiddlewares } from "./store/myshop/middlewares"
import { storeMystoreMiddlewares } from "./store/mystore/middlewares"

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    ...storeMyshopMiddlewares,
    ...storeMystoreMiddlewares,
    ...adminMyshopMiddlewares,
    ...adminMystoreMiddlewares,
  ],
})
