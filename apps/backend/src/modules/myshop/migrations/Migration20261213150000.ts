import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261213150000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_myshop_store_status_created_at" ON "myshop_store" ("status", "created_at" DESC) WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_myshop_store_medusa_store_id" ON "myshop_store" ("medusa_store_id") WHERE medusa_store_id IS NOT NULL AND deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_myshop_store_sales_channel_id" ON "myshop_store" ("sales_channel_id") WHERE sales_channel_id IS NOT NULL AND deleted_at IS NULL;`
    )

    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_store_domain_hostname_verification" ON "store_domain" ("hostname", "verification_status") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_store_domain_store_id" ON "store_domain" ("store_id") WHERE deleted_at IS NULL;`
    )

    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_theme_installation_store_status" ON "theme_installation" ("store_id", "status") WHERE deleted_at IS NULL;`
    )

    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_theme_publication_store_pub_number" ON "theme_publication" ("store_id", "publication_number" DESC) WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_theme_publication_inst_pub_number" ON "theme_publication" ("installation_id", "publication_number" DESC) WHERE deleted_at IS NULL;`
    )

    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_theme_release_theme_ver_status" ON "theme_release" ("theme_id", "version", "release_status") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_theme_release_status_theme_ver" ON "theme_release" ("release_status", "theme_id", "version" DESC) WHERE deleted_at IS NULL;`
    )
  }

  override async down(): Promise<void> {
    this.addSql(`DROP INDEX IF EXISTS "IDX_myshop_store_status_created_at";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_myshop_store_medusa_store_id";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_myshop_store_sales_channel_id";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_store_domain_hostname_verification";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_store_domain_store_id";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_theme_installation_store_status";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_theme_publication_store_pub_number";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_theme_publication_inst_pub_number";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_theme_release_theme_ver_status";`)
    this.addSql(`DROP INDEX IF EXISTS "IDX_theme_release_status_theme_ver";`)
  }
}
