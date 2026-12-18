Logs de erros:

Logs do Storefront:

`
PS C:\Users\Hugoc\Documents\GitHub\MyShop> pnpm --filter @dtc/storefront run dev
$ next dev -p 3000 -H 0.0.0.0
▲ Next.js 16.3.8 (Turbopack)

- Local: http://localhost:3000
- Network: http://0.0.0.0:3000
- Environments: .env.local
  ✓ Ready in 8.2s
  ✓ Running next.config.js took 862ms

○ Compiling / ...
GET / 200 in 48s (next.js: 38.5s, proxy.ts: 2.5s, application-code: 6.9s)
[browser] You have Reduced Motion enabled on your device. Animations may not appear as expected.. For more information and steps for solving, visit https://motion.dev/troubleshooting/reduced-motion-disabled (../myshop/src/components/LandingHero.tsx:22:48)
GET /capshop/ao 200 in 8.5s (proxy.ts: 87ms)
GET /capshop/ao 200 in 5.8s (proxy.ts: 250ms)
⨯ Error: An unknown error occurred.
at Generator.next (<anonymous>)
at fulfilled (C:\Users\Hugoc\Documents\GitHub\MyShop\apps\storefront\.next\dev\server\chunks\ssr\0cy0_@medusajs_js-sdk_dist_esm_0sgi-hr._.js:16232:32) {
statusText: 'Internal Server Error',
status: 500,
digest: '51000776'
}
⨯ Error: An unknown error occurred.
at Generator.next (<anonymous>)
at fulfilled (C:\Users\Hugoc\Documents\GitHub\MyShop\apps\storefront\.next\dev\server\chunks\ssr\0cy0_@medusajs_js-sdk_dist_esm_0sgi-hr._.js:16232:32) {
statusText: 'Internal Server Error',
status: 500,
digest: '51000776'
}
⨯ Error: An unknown error occurred.
at Generator.next (<anonymous>)
at fulfilled (C:\Users\Hugoc\Documents\GitHub\MyShop\apps\storefront\.next\dev\server\chunks\ssr\0cy0_@medusajs_js-sdk_dist_esm_0sgi-hr._.js:16232:32) {
statusText: 'Internal Server Error',
status: 500,
digest: '51000776'
}
⨯ Error: An unknown error occurred.
at Generator.next (<anonymous>)
at fulfilled (C:\Users\Hugoc\Documents\GitHub\MyShop\apps\storefront\.next\dev\server\chunks\ssr\0cy0_@medusajs_js-sdk_dist_esm_0sgi-hr._.js:16232:32) {
statusText: 'Internal Server Error',
status: 500,
digest: '51000776'
}
GET /capshop/ao 200 in 84s (next.js: 10.2s, proxy.ts: 300ms, application-code: 73s)
│ GET http://localhost:9000/store/regions 200 in 11072ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/mystore/theme?tenant=capshop&.. 200 in 15057ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/customers/me?fields=%2Aorder.. 401 in 13770ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/collections?fields=id%2C%20.. 200 in 16018ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/carts/cart*01MA1C..?fields=sales_ch.. 200 in 17301ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/regions/reg_01M9Q.. 200 in 2119ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/products?limit=6&offset=.. 500 in 11132ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/shipping-options?cart_id=cart_01.. 200 in 16317ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/locales 200 in 11441ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/collections?fields=id%2Chan.. 200 in 11735ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 38ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/product-categorie..?fields=id%2Cnam.. 200 in 12410ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
GET /capshop/ao 200 in 87s (next.js: 11.7s, proxy.ts: 294ms, application-code: 75s)
│ GET http://localhost:9000/store/regions 200 in 10173ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/mystore/theme?tenant=capshop&.. 200 in 18661ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/customers/me?fields=%2Aorder.. 401 in 8979ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/collections?fields=id%2C%20.. 200 in 10534ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 13677ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/regions/reg_01M9Q.. 200 in 2035ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/products?limit=6&offset=.. 500 in 5090ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/shipping-options?cart_id=cart_01.. 200 in 17793ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 8ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/collections?fields=id%2Chan.. 200 in 12118ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
GET /api/mystore/wishlist 200 in 10.0s (next.js: 2.6s, application-code: 7.4s)
│ GET http://localhost:9000/store/mystore/wishlist 200 in 5310ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
GET /api/mystore/wishlist 200 in 924ms (next.js: 65ms, application-code: 858ms)
│ GET http://localhost:9000/store/mystore/wishlist 200 in 568ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
[browser] You have Reduced Motion enabled on your device. Animations may not appear as expected.. For more information and steps for solving, visit https://motion.dev/troubleshooting/reduced-motion-disabled (src/modules/layout/components/side-menu/index.tsx:53:48)
[browser] You have Reduced Motion enabled on your device. Animations may not appear as expected.. For more information and steps for solving, visit https://motion.dev/troubleshooting/reduced-motion-disabled (src/modules/layout/components/side-menu/index.tsx:53:48)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node_modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node*modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node*modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node*modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
⨯ Error: An unknown error occurred.
at Generator.next (<anonymous>)
at fulfilled (C:\Users\Hugoc\Documents\GitHub\MyShop\apps\storefront\.next\dev\server\chunks\ssr\0cy0_@medusajs_js-sdk_dist_esm_0sgi-hr._.js:16232:32) {
statusText: 'Internal Server Error',
status: 500,
digest: '51000776'
}
GET /capshop/ao 200 in 9.6s (next.js: 982ms, proxy.ts: 619ms, application-code: 8.0s)
│ GET http://localhost:9000/store/regions 200 in 20ms (cache hit)
│ GET http://localhost:9000/store/mystore/theme?tenant=capshop&.. 200 in 26ms (cache hit)
│ GET http://localhost:9000/store/collections?fields=id%2C%20.. 200 in 25ms (cache hit)
│ GET http://localhost:9000/store/regions/reg*01M9Q.. 200 in 20ms (cache hit)
│ GET http://localhost:9000/store/customers/me?fields=%2Aorder.. 401 in 1733ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 2659ms (cache skip) │ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/products?limit=6&offset=.. 500 in 2868ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/shipping-options?cart_id=cart_01.. 200 in 2024ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/locales 200 in 3ms (cache hit)
│ GET http://localhost:9000/store/collections?fields=id%2Chan.. 200 in 21ms (cache hit)
│ GET http://localhost:9000/store/product-categorie..?fields=id%2Cnam.. 200 in 31ms (cache hit)
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 9ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
[browser] You have Reduced Motion enabled on your device. Animations may not appear as expected.. For more information and steps for solving, visit https://motion.dev/troubleshooting/reduced-motion-disabled (src/modules/layout/components/side-menu/index.tsx:53:48)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node_modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node*modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
GET /api/mystore/wishlist 200 in 306ms (next.js: 85ms, application-code: 221ms)
│ GET http://localhost:9000/store/mystore/wishlist 200 in 154ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
⨯ Error: An unknown error occurred.
at Generator.next (<anonymous>)
at fulfilled (C:\Users\Hugoc\Documents\GitHub\MyShop\apps\storefront\.next\dev\server\chunks\ssr\0cy0_@medusajs_js-sdk_dist_esm_0sgi-hr._.js:16232:32) {
statusText: 'Internal Server Error',
status: 500,
digest: '51000776'
}
GET /capshop/ao 200 in 2.8s (next.js: 111ms, proxy.ts: 149ms, application-code: 2.6s)
│ GET http://localhost:9000/store/regions 200 in 12ms (cache hit)
│ GET http://localhost:9000/store/mystore/theme?tenant=capshop&.. 200 in 6ms (cache hit)
│ GET http://localhost:9000/store/collections?fields=id%2C%20.. 200 in 24ms (cache hit)
│ GET http://localhost:9000/store/regions/reg*01M9Q.. 200 in 12ms (cache hit)
│ GET http://localhost:9000/store/customers/me?fields=%2Aorder.. 401 in 402ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 606ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/products?limit=6&offset=.. 500 in 803ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/shipping-options?cart_id=cart_01.. 200 in 842ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/locales 200 in 4ms (cache hit)
│ GET http://localhost:9000/store/collections?fields=id%2Chan.. 200 in 10ms (cache hit)
│ GET http://localhost:9000/store/product-categorie..?fields=id%2Cnam.. 200 in 7ms (cache hit)
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 4ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
[browser] You have Reduced Motion enabled on your device. Animations may not appear as expected.. For more information and steps for solving, visit https://motion.dev/troubleshooting/reduced-motion-disabled (src/modules/layout/components/side-menu/index.tsx:53:48)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node_modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node*modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] Encountered two children with the same key, `Coleção-/mystore`. Keys should be unique so that components maintain their identity across updates. Non-unique keys may cause children to be duplicated and/or omitted — the behavior is unsupported and could change in a future version.
GET /api/mystore/wishlist 200 in 880ms (next.js: 537ms, application-code: 343ms)
│ GET http://localhost:9000/store/mystore/wishlist 200 in 272ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
⨯ Error: An unknown error occurred.
at Generator.next (<anonymous>)
at fulfilled (C:\Users\Hugoc\Documents\GitHub\MyShop\apps\storefront\.next\dev\server\chunks\ssr\0cy0_@medusajs_js-sdk_dist_esm_0sgi-hr._.js:16232:32) {
statusText: 'Internal Server Error',
status: 500,
digest: '51000776'
}
GET /capshop/ao 200 in 3.5s (next.js: 191ms, proxy.ts: 191ms, application-code: 3.1s)
│ GET http://localhost:9000/store/regions 200 in 28ms (cache hit)
│ GET http://localhost:9000/store/mystore/theme?tenant=capshop&.. 200 in 15ms (cache hit)
│ GET http://localhost:9000/store/collections?fields=id%2C%20.. 200 in 37ms (cache hit)
│ GET http://localhost:9000/store/regions/reg*01M9Q.. 200 in 3ms (cache hit)
│ GET http://localhost:9000/store/customers/me?fields=%2Aorder.. 401 in 551ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 861ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/products?limit=6&offset=.. 500 in 775ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/shipping-options?cart_id=cart_01.. 200 in 1105ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/locales 200 in 5ms (cache hit)
│ GET http://localhost:9000/store/collections?fields=id%2Chan.. 200 in 23ms (cache hit)
│ GET http://localhost:9000/store/product-categorie..?fields=id%2Cnam.. 200 in 21ms (cache hit)
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 5ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
GET /api/mystore/wishlist 200 in 199ms (next.js: 26ms, application-code: 174ms)
│ GET http://localhost:9000/store/mystore/wishlist 200 in 126ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
[browser] You have Reduced Motion enabled on your device. Animations may not appear as expected.. For more information and steps for solving, visit https://motion.dev/troubleshooting/reduced-motion-disabled (src/modules/layout/components/side-menu/index.tsx:53:48)
[browser] Encountered two children with the same key, `Coleção-/mystore`. Keys should be unique so that components maintain their identity across updates. Non-unique keys may cause children to be duplicated and/or omitted — the behavior is unsupported and could change in a future version.
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node_modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node*modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] Uncaught Error: Switched to client rendering because the server rendering errored:

An unknown error occurred.
at <anonymous> (..\..\node*modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?182:16232:32)
⨯ Error: An unknown error occurred.
at Generator.next (<anonymous>)
at fulfilled (C:\Users\Hugoc\Documents\GitHub\MyShop\apps\storefront\.next\dev\server\chunks\ssr\0cy0_@medusajs_js-sdk_dist_esm_0sgi-hr._.js:16232:32) {
statusText: 'Internal Server Error',
status: 500,
digest: '51000776'
}
GET /capshop/ao 200 in 3.9s (next.js: 216ms, proxy.ts: 287ms, application-code: 3.4s)
│ GET http://localhost:9000/store/regions 200 in 191ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/mystore/theme?tenant=capshop&.. 200 in 230ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/customers/me?fields=%2Aorder.. 401 in 201ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/collections?fields=id%2C%20.. 200 in 325ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/carts/cart*01MA1C..?fields=sales_ch.. 200 in 513ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/regions/reg_01M9Q.. 200 in 214ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/products?limit=6&offset=.. 500 in 616ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/shipping-options?cart_id=cart_01.. 200 in 1134ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/locales 200 in 233ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 5ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/collections?fields=id%2Chan.. 200 in 430ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/product-categorie..?fields=id%2Cnam.. 200 in 444ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
[browser] You have Reduced Motion enabled on your device. Animations may not appear as expected.. For more information and steps for solving, visit https://motion.dev/troubleshooting/reduced-motion-disabled (src/modules/layout/components/side-menu/index.tsx:53:48)
[browser] Encountered two children with the same key, `Coleção-/mystore`. Keys should be unique so that components maintain their identity across updates. Non-unique keys may cause children to be duplicated and/or omitted — the behavior is unsupported and could change in a future version.
GET /api/mystore/wishlist 200 in 155ms (next.js: 19ms, application-code: 136ms)
│ GET http://localhost:9000/store/mystore/wishlist 200 in 92ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node_modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node*modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
⨯ Error: An unknown error occurred.
at Generator.next (<anonymous>)
at fulfilled (C:\Users\Hugoc\Documents\GitHub\MyShop\apps\storefront\.next\dev\server\chunks\ssr\0cy0_@medusajs_js-sdk_dist_esm_0sgi-hr._.js:16232:32) {
statusText: 'Internal Server Error',
status: 500,
digest: '51000776'
}
GET /capshop/ao 200 in 4.3s (next.js: 107ms, proxy.ts: 157ms, application-code: 4.0s)
│ GET http://localhost:9000/store/regions 200 in 8ms (cache hit)
│ GET http://localhost:9000/store/mystore/theme?tenant=capshop&.. 200 in 13ms (cache hit)
│ GET http://localhost:9000/store/collections?fields=id%2C%20.. 200 in 29ms (cache hit)
│ GET http://localhost:9000/store/regions/reg*01M9Q.. 200 in 5ms (cache hit)
│ GET http://localhost:9000/store/customers/me?fields=%2Aorder.. 401 in 486ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 1105ms (cache skip) │ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/products?limit=6&offset=.. 500 in 1221ms (cache skip)
│ │ Cache skipped reason: (cache-control: no-cache (hard refresh))
│ GET http://localhost:9000/store/shipping-options?cart_id=cart_01.. 200 in 1120ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
│ GET http://localhost:9000/store/locales 200 in 4ms (cache hit)
│ GET http://localhost:9000/store/collections?fields=id%2Chan.. 200 in 15ms (cache hit)
│ GET http://localhost:9000/store/product-categorie..?fields=id%2Cnam.. 200 in 23ms (cache hit)
│ GET http://localhost:9000/store/carts/cart_01MA1C..?fields=sales_ch.. 200 in 4ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
[browser] You have Reduced Motion enabled on your device. Animations may not appear as expected.. For more information and steps for solving, visit https://motion.dev/troubleshooting/reduced-motion-disabled (src/modules/layout/components/side-menu/index.tsx:53:48)
[browser] Encountered two children with the same key, `Coleção-/mystore`. Keys should be unique so that components maintain their identity across updates. Non-unique keys may cause children to be duplicated and/or omitted — the behavior is unsupported and could change in a future version.
GET /api/mystore/wishlist 200 in 179ms (next.js: 18ms, application-code: 161ms)
│ GET http://localhost:9000/store/mystore/wishlist 200 in 116ms (cache skip)
│ │ Cache skipped reason: (cache: no-store)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node_modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
[browser] [MyShop] Transient storefront error: Error: An unknown error occurred.
at <anonymous> (..\..\node*modules\.pnpm\@medusajs+js-sdk@2.23.2\node_modules\@medusajs\js-sdk\src\client.ts:101:11)
at Generator.next (<anonymous>:1:23)
at fulfilled (about://React/Server/C:%5CUsers%5CHugoc%5CDocuments%5CGitHub%5CMyShop%5Capps%5Cstorefront%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C0cy0*@medusajs*js-sdk_dist_esm_0sgi-hr.*.js?1:16232:32)
`

## Logs do backend:

`PS C:\Users\Hugoc\Documents\GitHub\MyShop> pnpm --filter @dtc/backend run dev
$ medusa develop
info:    redisUrl not found. A fake redis instance will be used.
info:    Linting project...
info:    [Watcher] Using standard dev server (restart on file change)
info:    [Watcher] Watching filesystem to reload dev server on file change
info:    redisUrl not found. A fake redis instance will be used.
info:    redisUrl not found. A fake redis instance will be used.
info:    Skipping instrumentation registration. No register function found.
info:    redisUrl not found. A fake redis instance will be used.
warn:    Local Event Bus installed. This is not recommended for production.
info:    Locking module: Using "in-memory" as default.
✔ Server is ready on port: 9000 – 117943ms
info:    Admin URL → http://localhost:9000/app
info:    [Search] Seeding 1 index(es): product (index_empty)
info:    [Search] Seeding "product" (index_empty) into "product_v1"
error:   [Search] Failed to seed "product": select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /app ← - (304) - 246.635 ms
http:    GET /app/entry.jsx ← http://localhost:9000/app (200) - 6.635 ms
http:    GET /app/index.css ← http://localhost:9000/app/entry.jsx (200) - 6.986 ms
http:    GET /store/regions ← - (200) - 9635.224 ms
http:    GET /store/myshop/stores/capshop ← - (200) - 408.528 ms
http:    GET /store/myshop/stores/capshop ← - (200) - 177.675 ms
http:    GET /store/regions ← - (200) - 8545.586 ms
http:    GET /store/regions ← - (200) - 8815.334 ms
http:    GET /store/regions ← - (200) - 9808.903 ms
http:    GET /store/regions ← - (200) - 11513.665 ms
http:    GET /store/mystore/theme?tenant=[redacted]&host=[redacted] ← - (200) - 13777.199 ms
http:    GET /store/mystore/theme?tenant=[redacted]&host=[redacted] ← - (200) - 13658.347 ms
http:    GET /store/mystore/theme?tenant=[redacted]&host=[redacted] ← - (200) - 14192.142 ms
http:    GET /store/mystore/theme?tenant=[redacted]&host=[redacted] ← - (200) - 13909.275 ms
http:    GET /store/customers/me?fields=%2Aorders ← - (401) - 4073.797 ms
http:    GET /store/customers/me?fields=%2Aorders ← - (401) - 4053.005 ms
http:    GET /store/customers/me?fields=%2Aorders ← - (401) - 4063.736 ms
http:    GET /store/customers/me?fields=%2Aorders ← - (401) - 4716.368 ms
http:    GET /store/collections?fields=id%2C%20handle%2C%20title&limit=100&offset=0 ← - (200) - 5384.648 ms
http:    GET /store/collections?fields=id%2C%20handle%2C%20title&limit=100&offset=0 ← - (200) - 5934.429 ms
http:    GET /store/collections?fields=id%2C%20handle%2C%20title&limit=100&offset=0 ← - (200) - 6189.243 ms
http:    GET /store/collections?fields=id%2C%20handle%2C%20title&limit=100&offset=0 ← - (200) - 6242.749 ms
http:    GET /store/carts/cart_01MA1C7YRHCBC33W14Y3D7X8AY?fields=sales_channel_id%2C%20%2Aitems%2C%20%2Aregion%2C%20%2Aitems.product%2C%20%2Aitems.variant%2C%20%2Aitems.thumbnail%2C%20%2Aitems.metadata%2C%20%2Bitems.total%2C%20%2Apromotions%2C%20%2Bshipping_methods.name ← - (200) - 7800.422 ms
http:    GET /store/carts/cart_01MA1C7YRHCBC33W14Y3D7X8AY?fields=sales_channel_id%2C%20%2Aitems%2C%20%2Aregion%2C%20%2Aitems.product%2C%20%2Aitems.variant%2C%20%2Aitems.thumbnail%2C%20%2Aitems.metadata%2C%20%2Bitems.total%2C%20%2Apromotions%2C%20%2Bshipping_methods.name ← - (200) - 7677.043 ms
http:    GET /store/carts/cart_01MA1C7YRHCBC33W14Y3D7X8AY?fields=sales_channel_id%2C%20%2Aitems%2C%20%2Aregion%2C%20%2Aitems.product%2C%20%2Aitems.variant%2C%20%2Aitems.thumbnail%2C%20%2Aitems.metadata%2C%20%2Bitems.total%2C%20%2Apromotions%2C%20%2Bshipping_methods.name ← - (200) - 7548.057 ms
http:    GET /store/carts/cart_01MA1C7YRHCBC33W14Y3D7X8AY?fields=sales_channel_id%2C%20%2Aitems%2C%20%2Aregion%2C%20%2Aitems.product%2C%20%2Aitems.variant%2C%20%2Aitems.thumbnail%2C%20%2Aitems.metadata%2C%20%2Bitems.total%2C%20%2Apromotions%2C%20%2Bshipping_methods.name ← - (200) - 8073.584 ms
http:    GET /store/regions/reg_01M9QDMJ0BF6ZCTCGPD9NVPY2M ← - (200) - 268.444 ms
http:    GET /store/regions/reg_01M9QDMJ0BF6ZCTCGPD9NVPY2M ← - (200) - 687.565 ms
http:    GET /store/regions/reg_01M9QDMJ0BF6ZCTCGPD9NVPY2M ← - (200) - 1249.742 ms
http:    GET /store/regions/reg_01M9QDMJ0BF6ZCTCGPD9NVPY2M ← - (200) - 1470.888 ms
error:   select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /store/products?limit=6&offset=0&region_id=[redacted]&fields=%2Avariants.calculated_price%2C%2Bvariants.inventory_quantity%2C%2Avariants.images%2C%2Avariants.options%2C%2Bmetadata%2C%2Btags%2C&sales_channel_id=[redacted] ← - (500) - 4861.115 ms
error:   select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /store/products?limit=6&offset=0&region_id=[redacted]&fields=%2Avariants.calculated_price%2C%2Bvariants.inventory_quantity%2C%2Avariants.images%2C%2Avariants.options%2C%2Bmetadata%2C%2Btags%2C&sales_channel_id=[redacted] ← - (500) - 10666.831 ms
error:   select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /store/products?limit=6&offset=0&region_id=[redacted]&fields=%2Avariants.calculated_price%2C%2Bvariants.inventory_quantity%2C%2Avariants.images%2C%2Avariants.options%2C%2Bmetadata%2C%2Btags%2C&sales_channel_id=[redacted] ← - (500) - 10423.730 ms
error:   select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /store/products?limit=6&offset=0&region_id=[redacted]&fields=%2Avariants.calculated_price%2C%2Bvariants.inventory_quantity%2C%2Avariants.images%2C%2Avariants.options%2C%2Bmetadata%2C%2Btags%2C&sales_channel_id=[redacted] ← - (500) - 10809.082 ms
http:    GET /store/shipping-options?cart_id=[redacted] ← - (200) - 15703.494 ms
http:    GET /store/shipping-options?cart_id=[redacted] ← - (200) - 16240.028 ms
http:    GET /store/shipping-options?cart_id=[redacted] ← - (200) - 16500.484 ms
http:    GET /store/shipping-options?cart_id=[redacted] ← - (200) - 16399.758 ms
http:    GET /app ← - (304) - 99.087 ms
http:    GET /app/entry.jsx ← http://localhost:9000/app (200) - 1.739 ms
http:    GET /app/index.css ← http://localhost:9000/app/entry.jsx (304) - 1371.572 ms
http:    GET /store/locales ← - (200) - 9455.461 ms
http:    GET /store/locales ← - (200) - 4802.492 ms
http:    GET /store/collections?fields=id%2Chandle%2Ctitle&limit=100&offset=0 ← - (200) - 5046.563 ms
http:    GET /store/product-categories?fields=id%2Cname%2Chandle%2Cparent_category_id%2Ccategory_children.id%2Ccategory_children.name%2Ccategory_children.handle&limit=100 ← - (200) - 5267.991 ms
http:    GET /store/collections?fields=id%2Chandle%2Ctitle&limit=100&offset=0 ← - (200) - 5408.127 ms
http:    GET /store/collections?fields=id%2Chandle%2Ctitle&limit=100&offset=0 ← - (200) - 5834.276 ms
http:    GET /store/locales ← - (200) - 6367.565 ms
http:    GET /store/product-categories?fields=id%2Cname%2Chandle%2Cparent_category_id%2Ccategory_children.id%2Ccategory_children.name%2Ccategory_children.handle&limit=100 ← - (200) - 6570.504 ms
http:    GET /store/mystore/wishlist ← - (200) - 3725.787 ms
http:    GET /store/mystore/wishlist ← - (200) - 377.366 ms
http:    GET /admin/feature-flags ← http://localhost:9000/app (200) - 13.799 ms
http:    GET /admin/modules ← http://localhost:9000/app (401) - 6.430 ms
http:    GET /admin/users/me ← http://localhost:9000/app (401) - 12.247 ms
http:    GET /cloud/auth ← http://localhost:9000/app/login (304) - 8.595 ms
http:    GET /auth/user/providers ← http://localhost:9000/app/login (304) - 199.598 ms
http:    POST /auth/user/emailpass ← http://localhost:9000/app/login (200) - 1244.045 ms
http:    POST /auth/session ← http://localhost:9000/app/login (200) - 40.590 ms
http:    GET /admin/modules ← http://localhost:9000/app (200) - 32.921 ms
http:    GET /admin/users/me ← http://localhost:9000/app (200) - 83.650 ms
http:    GET /admin/layouts/configurations?limit=1&fields=id ← http://localhost:9000/app (200) - 941.937 ms
http:    GET /admin/layouts/sidebar/configuration ← http://localhost:9000/app (200) - 1281.359 ms
http:    GET /admin/stores ← http://localhost:9000/app (200) - 1579.551 ms
http:    GET /admin/layouts/topbar/configuration ← http://localhost:9000/app (200) - 1020.092 ms
http:    GET /admin/cloud/announcements ← http://localhost:9000/app (200) - 3423.774 ms
http:    GET /admin/notifications?limit=1&offset=0&fields=created_at ← http://localhost:9000/app (304) - 879.282 ms
http:    GET /admin/regions?limit=1000&fields=id%2Cname ← http://localhost:9000/app/orders (304) - 227.090 ms
http:    GET /admin/sales-channels?limit=1000&fields=id%2Cname ← http://localhost:9000/app/orders (200) - 306.618 ms
http:    GET /admin/layouts/order.list/configuration ← http://localhost:9000/app/orders (304) - 611.345 ms
http:    GET /admin/orders?fields=id%2Cstatus%2Ccreated_at%2Cemail%2Cdisplay_id%2Ccustom_display_id%2Cpayment_status%2Cfulfillment_status%2Ctotal%2Ccurrency_code%2C%2Acustomer%2C%2Asales_channel%2C%2Apayment_collections%2C%2Ashipping_address&limit=20&offset=0&order=-created_at ← http://localhost:9000/app/orders (304) - 760.841 ms
http:    GET /admin/mystore/health ← http://localhost:9000/app/integrations (200) - 41.550 ms
http:    GET /admin/mystore/health ← http://localhost:9000/app/integrations (200) - 20.484 ms
http:    GET /admin/notifications?limit=1&offset=0&fields=created_at ← http://localhost:9000/app/integrations (304) - 55.752 ms
http:    GET /admin/mystore/health ← http://localhost:9000/app/integrations (200) - 34.826 ms
http:    GET /admin/mystore/overview ← http://localhost:9000/app/myshop-hub (200) - 321.425 ms
http:    GET /admin/mystore/marketplace ← http://localhost:9000/app/marketplace (200) - 134.073 ms
http:    GET /app/@fs/C:/Users/Hugoc/Documents/GitHub/MyShop/apps/backend/src/admin/assets/themes/obsidian-noir.jpg ← http://localhost:9000/app/marketplace (200) - 5.897 ms
http:    GET /app/@fs/C:/Users/Hugoc/Documents/GitHub/MyShop/apps/backend/src/admin/assets/themes/sky-blue.jpg ← http://localhost:9000/app/marketplace (200) - 3.623 ms
http:    GET /app/@fs/C:/Users/Hugoc/Documents/GitHub/MyShop/apps/backend/src/admin/assets/themes/slate-minimal.jpg ← http://localhost:9000/app/marketplace (200) - 5.914 ms
http:    GET /images/hero_sky_blue_wave.jpg ← http://localhost:9000/app/marketplace (404) - 11.293 ms
http:    GET /admin/notifications?limit=1&offset=0&fields=created_at ← http://localhost:9000/app/marketplace (304) - 38.119 ms
http:    GET /admin/mystore/stores ← http://localhost:9000/app/themes (200) - 214.665 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 7.808 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 6.435 ms
http:    GET /admin/notifications?limit=1&offset=0&fields=created_at ← http://localhost:9000/app/themes (304) - 90.984 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 7.493 ms
http:    GET /admin/notifications?limit=1&offset=0&fields=created_at ← http://localhost:9000/app/themes (304) - 43.385 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 7.025 ms
http:    GET /admin/notifications?limit=1&offset=0&fields=created_at ← http://localhost:9000/app/themes (304) - 43.776 ms
http:    POST /admin/mystore/stores/01MA18M15NFTC9PNHP0AYJRZBH/theme/draft ← http://localhost:9000/app/themes (200) - 621.481 ms
http:    POST /admin/mystore/stores/01MA18M15NFTC9PNHP0AYJRZBH/theme/publish ← http://localhost:9000/app/themes (200) - 248.387 ms
http:    GET /admin/mystore/stores ← http://localhost:9000/app/themes (200) - 237.873 ms
http:    GET /store/regions ← - (200) - 130.860 ms
http:    GET /store/myshop/stores/capshop ← - (200) - 187.646 ms
http:    GET /store/regions ← - (200) - 404.111 ms
http:    GET /store/customers/me?fields=%2Aorders ← - (401) - 1059.558 ms
http:    GET /store/mystore/theme?tenant=[redacted]&host=[redacted] ← - (200) - 1764.868 ms
http:    GET /store/collections?fields=id%2C%20handle%2C%20title&limit=100&offset=0 ← - (200) - 1267.892 ms
http:    GET /store/regions/reg_01M9QDMJ0BF6ZCTCGPD9NVPY2M ← - (200) - 1357.308 ms
http:    GET /store/carts/cart_01MA1C7YRHCBC33W14Y3D7X8AY?fields=sales_channel_id%2C%20%2Aitems%2C%20%2Aregion%2C%20%2Aitems.product%2C%20%2Aitems.variant%2C%20%2Aitems.thumbnail%2C%20%2Aitems.metadata%2C%20%2Bitems.total%2C%20%2Apromotions%2C%20%2Bshipping_methods.name ← - (200) - 1982.299 ms
http:    POST /admin/mystore/stores/sync ← http://localhost:9000/app/themes (200) - 2765.373 ms
error:   select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /store/products?limit=6&offset=0&region_id=[redacted]&fields=%2Avariants.calculated_price%2C%2Bvariants.inventory_quantity%2C%2Avariants.images%2C%2Avariants.options%2C%2Bmetadata%2C%2Btags%2C&sales_channel_id=[redacted] ← - (500) - 2490.150 ms
http:    GET /admin/mystore/stores ← http://localhost:9000/app/themes (304) - 708.413 ms
http:    GET /store/shipping-options?cart_id=[redacted] ← - (200) - 1971.873 ms
http:    GET /store/collections?fields=id%2Chandle%2Ctitle&limit=100&offset=0 ← - (200) - 116.415 ms
http:    GET /store/product-categories?fields=id%2Cname%2Chandle%2Cparent_category_id%2Ccategory_children.id%2Ccategory_children.name%2Ccategory_children.handle&limit=100 ← - (200) - 173.056 ms
http:    GET /store/mystore/wishlist ← - (200) - 133.728 ms
http:    GET /store/myshop/stores/capshop ← - (200) - 88.447 ms
http:    GET /store/customers/me?fields=%2Aorders ← - (401) - 61.143 ms
http:    GET /store/carts/cart_01MA1C7YRHCBC33W14Y3D7X8AY?fields=sales_channel_id%2C%20%2Aitems%2C%20%2Aregion%2C%20%2Aitems.product%2C%20%2Aitems.variant%2C%20%2Aitems.thumbnail%2C%20%2Aitems.metadata%2C%20%2Bitems.total%2C%20%2Apromotions%2C%20%2Bshipping_methods.name ← - (200) - 219.914 ms
error:   select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /store/products?limit=6&offset=0&region_id=[redacted]&fields=%2Avariants.calculated_price%2C%2Bvariants.inventory_quantity%2C%2Avariants.images%2C%2Avariants.options%2C%2Bmetadata%2C%2Btags%2C&sales_channel_id=[redacted] ← - (500) - 694.947 ms
http:    GET /store/shipping-options?cart_id=[redacted] ← - (200) - 823.828 ms
http:    GET /store/mystore/wishlist ← - (200) - 151.315 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 8.843 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 4.877 ms
http:    GET /admin/notifications?limit=1&offset=0&fields=created_at ← http://localhost:9000/app/themes (304) - 90.231 ms
http:    POST /admin/mystore/stores/01MA18M15NFTC9PNHP0AYJRZBH/theme/draft ← http://localhost:9000/app/themes (200) - 235.739 ms
http:    POST /admin/mystore/stores/01MA18M15NFTC9PNHP0AYJRZBH/theme/publish ← http://localhost:9000/app/themes (200) - 192.969 ms
http:    GET /admin/mystore/stores ← http://localhost:9000/app/themes (200) - 212.391 ms
http:    POST /admin/mystore/stores/sync ← http://localhost:9000/app/themes (200) - 480.364 ms
http:    GET /admin/mystore/stores ← http://localhost:9000/app/themes (304) - 195.348 ms
http:    GET /store/myshop/stores/capshop ← - (200) - 143.622 ms
http:    GET /store/mystore/theme?tenant=[redacted]&host=[redacted] ← - (200) - 198.399 ms
http:    GET /store/customers/me?fields=%2Aorders ← - (401) - 75.503 ms
http:    GET /store/carts/cart_01MA1C7YRHCBC33W14Y3D7X8AY?fields=sales_channel_id%2C%20%2Aitems%2C%20%2Aregion%2C%20%2Aitems.product%2C%20%2Aitems.variant%2C%20%2Aitems.thumbnail%2C%20%2Aitems.metadata%2C%20%2Bitems.total%2C%20%2Apromotions%2C%20%2Bshipping_methods.name ← - (200) - 406.729 ms
error:   select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /store/products?limit=6&offset=0&region_id=[redacted]&fields=%2Avariants.calculated_price%2C%2Bvariants.inventory_quantity%2C%2Avariants.images%2C%2Avariants.options%2C%2Bmetadata%2C%2Btags%2C&sales_channel_id=[redacted] ← - (500) - 660.430 ms
http:    GET /store/shipping-options?cart_id=[redacted] ← - (200) - 1078.962 ms
http:    GET /store/mystore/wishlist ← - (200) - 112.159 ms
http:    GET /store/myshop/stores/capshop ← - (200) - 69.972 ms
http:    GET /store/regions ← - (200) - 156.803 ms
http:    GET /store/mystore/theme?tenant=[redacted]&host=[redacted] ← - (200) - 202.021 ms
http:    GET /store/customers/me?fields=%2Aorders ← - (401) - 57.176 ms
http:    GET /store/collections?fields=id%2C%20handle%2C%20title&limit=100&offset=0 ← - (200) - 98.415 ms
http:    GET /store/carts/cart_01MA1C7YRHCBC33W14Y3D7X8AY?fields=sales_channel_id%2C%20%2Aitems%2C%20%2Aregion%2C%20%2Aitems.product%2C%20%2Aitems.variant%2C%20%2Aitems.thumbnail%2C%20%2Aitems.metadata%2C%20%2Bitems.total%2C%20%2Apromotions%2C%20%2Bshipping_methods.name ← - (200) - 253.508 ms
http:    GET /store/regions/reg_01M9QDMJ0BF6ZCTCGPD9NVPY2M ← - (200) - 143.519 ms
error:   select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /store/products?limit=6&offset=0&region_id=[redacted]&fields=%2Avariants.calculated_price%2C%2Bvariants.inventory_quantity%2C%2Avariants.images%2C%2Avariants.options%2C%2Bmetadata%2C%2Btags%2C&sales_channel_id=[redacted] ← - (500) - 585.729 ms
http:    GET /store/shipping-options?cart_id=[redacted] ← - (200) - 1091.866 ms
http:    GET /store/locales ← - (200) - 156.511 ms
http:    GET /store/collections?fields=id%2Chandle%2Ctitle&limit=100&offset=0 ← - (200) - 229.375 ms
http:    GET /store/product-categories?fields=id%2Cname%2Chandle%2Cparent_category_id%2Ccategory_children.id%2Ccategory_children.name%2Ccategory_children.handle&limit=100 ← - (200) - 227.957 ms
http:    GET /store/mystore/wishlist ← - (200) - 78.284 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 6.710 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 4.752 ms
http:    GET /admin/notifications?limit=1&offset=0&fields=created_at ← http://localhost:9000/app/themes (304) - 68.061 ms
http:    POST /admin/mystore/themes/validate ← http://localhost:9000/app/themes (200) - 164.673 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 3.661 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 4.594 ms
http:    GET /admin/mystore/marketplace ← http://localhost:9000/app/marketplace (200) - 116.651 ms
http:    GET /app/@fs/C:/Users/Hugoc/Documents/GitHub/MyShop/apps/backend/src/admin/assets/themes/obsidian-noir.jpg ← http://localhost:9000/app/marketplace (304) - 6.449 ms
http:    GET /app/@fs/C:/Users/Hugoc/Documents/GitHub/MyShop/apps/backend/src/admin/assets/themes/sky-blue.jpg ← http://localhost:9000/app/marketplace (304) - 6.133 ms
http:    GET /app/@fs/C:/Users/Hugoc/Documents/GitHub/MyShop/apps/backend/src/admin/assets/themes/slate-minimal.jpg ← http://localhost:9000/app/marketplace (304) - 5.375 ms
http:    GET /admin/price-lists?limit=20&offset=0 ← http://localhost:9000/app/price-lists (200) - 110.782 ms
http:    GET /admin/layouts/price_list.list/configuration ← http://localhost:9000/app/price-lists (200) - 181.193 ms
info:    column a1.line_item_min_quantity does not exist
http:    GET /admin/promotions?limit=20&offset=0 ← http://localhost:9000/app/promotions (400) - 333.383 ms
http:    GET /admin/layouts/promotion.list/configuration ← http://localhost:9000/app/promotions (200) - 481.456 ms
http:    GET /admin/campaigns?limit=20&offset=0 ← http://localhost:9000/app/campaigns (200) - 160.142 ms
http:    GET /admin/layouts/campaign.list/configuration ← http://localhost:9000/app/campaigns (200) - 246.212 ms
http:    GET /admin/customers?limit=20&offset=0 ← http://localhost:9000/app/customers (200) - 152.149 ms
http:    GET /admin/customer-groups?limit=1000 ← http://localhost:9000/app/customers (200) - 288.716 ms
http:    GET /admin/layouts/customer.list/configuration ← http://localhost:9000/app/customers (200) - 454.929 ms
http:    GET /admin/stock-locations?limit=1000 ← http://localhost:9000/app/inventory (200) - 259.887 ms
http:    GET /admin/inventory-items?limit=20 ← http://localhost:9000/app/inventory (200) - 431.258 ms
http:    GET /admin/layouts/inventory_item.list/configuration ← http://localhost:9000/app/inventory (200) - 425.587 ms
http:    GET /admin/users/me ← http://localhost:9000/app/inventory (304) - 36.626 ms
info:    column a1.line_item_min_quantity does not exist
http:    GET /admin/promotions?limit=20&offset=0 ← http://localhost:9000/app/promotions (400) - 117.225 ms
http:    GET /admin/mystore/overview ← http://localhost:9000/app/myshop-hub (200) - 224.894 ms
http:    GET /admin/notifications?limit=1&offset=0&fields=created_at ← http://localhost:9000/app/myshop-hub (304) - 65.951 ms
http:    GET /admin/regions?limit=1000&fields=id%2Cname ← http://localhost:9000/app/orders (304) - 146.740 ms
http:    GET /admin/sales-channels?limit=1000&fields=id%2Cname ← http://localhost:9000/app/orders (304) - 637.674 ms
http:    GET /admin/orders?fields=id%2Cstatus%2Ccreated_at%2Cemail%2Cdisplay_id%2Ccustom_display_id%2Cpayment_status%2Cfulfillment_status%2Ctotal%2Ccurrency_code%2C%2Acustomer%2C%2Asales_channel%2C%2Apayment_collections%2C%2Ashipping_address&limit=20&offset=0&order=-created_at ← http://localhost:9000/app/orders (304) - 667.697 ms
http:    GET /admin/layouts/order.list/configuration ← http://localhost:9000/app/orders (304) - 1063.745 ms
http:    GET /admin/mystore/health ← http://localhost:9000/app/integrations (200) - 54.966 ms
http:    GET /images/hero_myshop_abstract_cartoon.jpg ← http://localhost:9000/app/themes (404) - 5.669 ms
http:    GET /admin/mystore/stores ← http://localhost:9000/app/themes (304) - 175.127 ms
http:    GET /store/myshop/stores/capshop ← - (200) - 105.744 ms
http:    GET /store/mystore/theme?tenant=[redacted]&host=[redacted] ← - (200) - 155.559 ms
http:    GET /store/customers/me?fields=%2Aorders ← - (401) - 103.373 ms
http:    GET /store/collections?fields=id%2C%20handle%2C%20title&limit=100&offset=0 ← - (200) - 241.261 ms
http:    GET /store/carts/cart_01MA1C7YRHCBC33W14Y3D7X8AY?fields=sales_channel_id%2C%20%2Aitems%2C%20%2Aregion%2C%20%2Aitems.product%2C%20%2Aitems.variant%2C%20%2Aitems.thumbnail%2C%20%2Aitems.metadata%2C%20%2Bitems.total%2C%20%2Apromotions%2C%20%2Bshipping_methods.name ← - (200) - 783.081 ms
error:   select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
error: select "ppo"."product_id", "ppo"."product_option_id", "ppov"."product_option_value_id" from "product_product_option" as "ppo" left join "product_product_option_value" as "ppov" on "ppov"."product_product_option_id" = "ppo"."id" and "ppov"."deleted_at" is null left join "product_option_value" as "pov" on "pov"."id" = "ppov"."product_option_value_id" where "ppo"."product_id" in ($1, $2, $3, $4) and "ppo"."deleted_at" is null order by ppo.rank asc, ppo.created_at asc, ppo.id asc, pov.rank asc nulls last, pov.created_at asc, pov.id asc - WITHIN GROUP is required for ordered-set aggregate rank
    at parseErrorMessage (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:395:9)
    at Parser.handlePacket (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:212:19)
    at Parser.parse (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\parser.ts:105:30)
    at Socket.<anonymous> (C:\Users\Hugoc\Documents\GitHub\MyShop\node_modules\.pnpm\pg-protocol@1.16.1\node_modules\pg-protocol\src\index.ts:7:48)
    at Socket.emit (node:events:514:20)
    at addChunk (node:internal/streams/readable:605:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:556:3)
    at Socket.push (node:internal/streams/readable:436:5)
    at TCP.onStreamRead (node:internal/stream_base_commons:194:23) {
  length: 126,
  severity: 'ERROR',
  code: '42809',
  detail: undefined,
  hint: undefined,
  position: '437',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'parse_func.c',
  line: '398',
  routine: 'ParseFuncOrColumn'
}
http:    GET /store/products?limit=6&offset=0&region_id=[redacted]&fields=%2Avariants.calculated_price%2C%2Bvariants.inventory_quantity%2C%2Avariants.images%2C%2Avariants.options%2C%2Bmetadata%2C%2Btags%2C&sales_channel_id=[redacted] ← - (500) - 1006.375 ms
http:    GET /store/shipping-options?cart_id=[redacted] ← - (200) - 1039.578 ms
http:    GET /store/collections?fields=id%2Chandle%2Ctitle&limit=100&offset=0 ← - (200) - 180.124 ms
http:    GET /store/product-categories?fields=id%2Cname%2Chandle%2Cparent_category_id%2Ccategory_children.id%2Ccategory_children.name%2Ccategory_children.handle&limit=100 ← - (200) - 279.595 ms
http:    GET /store/mystore/wishlist ← - (200) - 100.540 ms`
