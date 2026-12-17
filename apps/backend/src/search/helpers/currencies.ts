/**
 * Supported pricing currencies indexed in Medusa Search / Meilisearch.
 * Keep in exact sync with `SEARCH_PRICE_CURRENCIES` in `apps/storefront/src/lib/search-client.ts`.
 */
export const PRICE_CURRENCIES = ["aoa", "eur", "usd"] as const

export type PriceCurrency = (typeof PRICE_CURRENCIES)[number]
