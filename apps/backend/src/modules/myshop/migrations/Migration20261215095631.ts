import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215095631 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "myshop_store" add column if not exists "default_country_code" text not null default 'dk';`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "myshop_store" drop column if exists "default_country_code";`);
  }

}
