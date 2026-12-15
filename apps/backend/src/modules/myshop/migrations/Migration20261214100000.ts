import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261214100000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `ALTER TABLE "myshop_store" ADD COLUMN IF NOT EXISTS "default_country_code" text NOT NULL DEFAULT 'dk';`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_myshop_store_slug_status" ON "myshop_store" ("slug", "status") WHERE deleted_at IS NULL;`
    )
  }

  override async down(): Promise<void> {
    this.addSql(`DROP INDEX IF EXISTS "IDX_myshop_store_slug_status";`)
    this.addSql(
      `ALTER TABLE "myshop_store" DROP COLUMN IF EXISTS "default_country_code";`
    )
  }
}
