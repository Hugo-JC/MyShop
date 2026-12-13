import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261213150500 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_wishlist_customer_id_unique" ON "wishlist" ("customer_id") WHERE customer_id IS NOT NULL AND deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_wishlist_guest_token_hash_unique" ON "wishlist" ("guest_token_hash") WHERE guest_token_hash IS NOT NULL AND deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_wishlist_item_wishlist_product" ON "wishlist_item" ("wishlist_id", "product_id") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_wishlist_item_product_id" ON "wishlist_item" ("product_id") WHERE deleted_at IS NULL;`
    )
  }

  override async down(): Promise<void> {
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_customer_id_unique";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_guest_token_hash_unique";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_item_wishlist_product";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_wishlist_item_product_id";`)
  }
}
