import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261213095041 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "theme_installation" drop constraint if exists "theme_installation_store_id_unique";`);
    this.addSql(`alter table if exists "store_domain" drop constraint if exists "store_domain_hostname_unique";`);
    this.addSql(`alter table if exists "myshop_store" drop constraint if exists "myshop_store_primary_domain_unique";`);
    this.addSql(`alter table if exists "myshop_store" drop constraint if exists "myshop_store_slug_unique";`);
    this.addSql(`create table if not exists "myshop_store" ("id" text not null, "name" text not null, "slug" text not null, "status" text check ("status" in ('active', 'suspended')) not null default 'active', "primary_domain" text not null, "medusa_store_id" text null, "sales_channel_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "myshop_store_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_myshop_store_slug_unique" ON "myshop_store" ("slug") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_myshop_store_primary_domain_unique" ON "myshop_store" ("primary_domain") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_myshop_store_deleted_at" ON "myshop_store" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "store_domain" ("id" text not null, "store_id" text not null, "hostname" text not null, "is_primary" boolean not null default true, "verification_status" text check ("verification_status" in ('pending', 'verified', 'failed')) not null default 'verified', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "store_domain_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_store_domain_hostname_unique" ON "store_domain" ("hostname") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_store_domain_deleted_at" ON "store_domain" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "theme_installation" ("id" text not null, "store_id" text not null, "theme_id" text not null, "theme_version" text not null, "status" text check ("status" in ('active', 'suspended')) not null default 'active', "schema_version" text not null default '1.0.0', "published_revision" integer not null default 1, "settings_json" jsonb not null, "draft_settings_json" jsonb not null, "sections_json" jsonb not null, "draft_sections_json" jsonb not null, "validation_report" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "theme_installation_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_theme_installation_store_id_unique" ON "theme_installation" ("store_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_theme_installation_deleted_at" ON "theme_installation" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "theme_publication" ("id" text not null, "store_id" text not null, "installation_id" text not null, "publication_number" integer not null, "theme_id" text not null, "theme_version" text not null, "settings_snapshot" jsonb not null, "sections_snapshot" jsonb not null, "validation_report" jsonb not null, "published_by" text not null default 'system', "published_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "theme_publication_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_theme_publication_deleted_at" ON "theme_publication" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "theme_release" ("id" text not null, "theme_id" text not null, "version" text not null, "name" text not null, "description" text null, "engine_api_version" text not null default '1.0', "release_status" text check ("release_status" in ('draft', 'published', 'archived')) not null default 'published', "manifest" jsonb not null, "default_settings" jsonb not null, "default_sections" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "theme_release_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_theme_release_deleted_at" ON "theme_release" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "myshop_store" cascade;`);

    this.addSql(`drop table if exists "store_domain" cascade;`);

    this.addSql(`drop table if exists "theme_installation" cascade;`);

    this.addSql(`drop table if exists "theme_publication" cascade;`);

    this.addSql(`drop table if exists "theme_release" cascade;`);
  }

}
