import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261214100500 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_customer_id_unique";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_guest_token_hash_unique";`)

    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_wishlist_store_customer_unique" ON "wishlist" ("store_id", "customer_id") WHERE store_id IS NOT NULL AND customer_id IS NOT NULL AND deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_wishlist_store_guest_unique" ON "wishlist" ("store_id", "guest_token_hash") WHERE store_id IS NOT NULL AND guest_token_hash IS NOT NULL AND deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_wishlist_global_customer_unique" ON "wishlist" ("customer_id") WHERE store_id IS NULL AND customer_id IS NOT NULL AND deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_wishlist_global_guest_unique" ON "wishlist" ("guest_token_hash") WHERE store_id IS NULL AND guest_token_hash IS NOT NULL AND deleted_at IS NULL;`
    )
  }

  override async down(): Promise<void> {
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_store_customer_unique";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_store_guest_unique";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_global_customer_unique";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_global_guest_unique";`)
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_wishlist_customer_id_unique" ON "wishlist" ("customer_id") WHERE customer_id IS NOT NULL AND deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_wishlist_guest_token_hash_unique" ON "wishlist" ("guest_token_hash") WHERE guest_token_hash IS NOT NULL AND deleted_at IS NULL;`
    )
  }
}
