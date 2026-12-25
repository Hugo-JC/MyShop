import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261225130000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "myshop_store" add column if not exists "owner_user_id" text null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_myshop_store_owner_user_id" ON "myshop_store" ("owner_user_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_myshop_store_owner_user_id";`);
    this.addSql(`alter table if exists "myshop_store" drop column if exists "owner_user_id";`);
  }

}
