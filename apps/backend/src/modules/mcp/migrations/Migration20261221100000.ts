import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261221100000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table if not exists "mcp_store_authorization" (
      "id" text not null,
      "store_id" text not null,
      "enabled" boolean not null default false,
      "access_mode" text check ("access_mode" in ('full', 'read_only', 'disabled')) not null default 'disabled',
      "allowed_domains" jsonb null,
      "max_bulk_items" integer not null default 25,
      "max_discount_percent_auto" integer not null default 20,
      "require_approval_for_publish" boolean not null default true,
      "require_approval_for_delete" boolean not null default true,
      "require_approval_for_finance" boolean not null default true,
      "updated_by" text null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "mcp_store_authorization_pkey" primary key ("id")
    );`)
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_mcp_store_auth_store_unique" ON "mcp_store_authorization" ("store_id") WHERE deleted_at IS NULL;`
    )

    this.addSql(`create table if not exists "mcp_oauth_client" (
      "id" text not null,
      "client_id" text not null,
      "registration_type" text check ("registration_type" in ('cimd', 'dcr', 'static')) not null default 'dcr',
      "client_name" text not null,
      "redirect_uris" jsonb not null,
      "logo_uri" text null,
      "client_uri" text null,
      "metadata_fetched_at" timestamptz null,
      "is_blocked" boolean not null default false,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "mcp_oauth_client_pkey" primary key ("id")
    );`)
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_mcp_oauth_client_id_unique" ON "mcp_oauth_client" ("client_id") WHERE deleted_at IS NULL;`
    )

    this.addSql(`create table if not exists "mcp_oauth_auth_code" (
      "id" text not null,
      "code_hash" text not null,
      "client_id" text not null,
      "user_id" text not null,
      "redirect_uri" text not null,
      "code_challenge" text not null,
      "resource" text not null,
      "scopes" jsonb not null,
      "allowed_store_ids" jsonb not null,
      "expires_at" timestamptz not null,
      "consumed_at" timestamptz null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "mcp_oauth_auth_code_pkey" primary key ("id")
    );`)
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_mcp_oauth_code_hash_unique" ON "mcp_oauth_auth_code" ("code_hash") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_mcp_oauth_code_expires" ON "mcp_oauth_auth_code" ("expires_at") WHERE deleted_at IS NULL;`
    )

    this.addSql(`create table if not exists "mcp_client_grant" (
      "id" text not null,
      "grant_type" text check ("grant_type" in ('oauth', 'pat')) not null default 'oauth',
      "owner_user_id" text not null,
      "client_id" text not null,
      "label" text null,
      "token_prefix" text null,
      "token_hash" text null,
      "refresh_token_hash" text null,
      "refresh_family_id" text null,
      "scopes" jsonb not null,
      "allowed_store_mode" text check ("allowed_store_mode" in ('all_authorized', 'selected')) not null default 'selected',
      "allowed_store_ids" jsonb null,
      "active_store_id" text null,
      "expires_at" timestamptz null,
      "last_used_at" timestamptz null,
      "revoked_at" timestamptz null,
      "revoked_by" text null,
      "revoke_reason" text null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "mcp_client_grant_pkey" primary key ("id")
    );`)
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_mcp_grant_token_hash_unique" ON "mcp_client_grant" ("token_hash") WHERE deleted_at IS NULL AND token_hash IS NOT NULL;`
    )
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_mcp_grant_refresh_hash_unique" ON "mcp_client_grant" ("refresh_token_hash") WHERE deleted_at IS NULL AND refresh_token_hash IS NOT NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_mcp_grant_owner_user" ON "mcp_client_grant" ("owner_user_id") WHERE deleted_at IS NULL;`
    )

    this.addSql(`create table if not exists "mcp_pending_action" (
      "id" text not null,
      "grant_id" text not null,
      "store_id" text null,
      "requested_by_user_id" text not null,
      "client_id" text not null,
      "tool_name" text not null,
      "risk_category" text check ("risk_category" in ('delete', 'finance', 'theme_publish', 'discount_high', 'bulk_mutation', 'store_admin')) not null default 'delete',
      "impact_summary" text not null,
      "payload_json" jsonb not null,
      "payload_hash" text not null,
      "status" text check ("status" in ('pending', 'approved', 'executed', 'rejected', 'expired', 'failed')) not null default 'pending',
      "expires_at" timestamptz not null,
      "decided_by_user_id" text null,
      "decided_at" timestamptz null,
      "execution_result_json" jsonb null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "mcp_pending_action_pkey" primary key ("id")
    );`)
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_mcp_pending_status_store" ON "mcp_pending_action" ("status", "store_id", "expires_at") WHERE deleted_at IS NULL;`
    )

    this.addSql(`create table if not exists "mcp_audit_log" (
      "id" text not null,
      "correlation_id" text not null,
      "grant_id" text null,
      "owner_user_id" text null,
      "client_id" text null,
      "store_id" text null,
      "store_slug" text null,
      "tool_name" text not null,
      "action_kind" text check ("action_kind" in ('read', 'write', 'approval_request', 'approval_exec', 'context_switch', 'auth', 'admin')) not null default 'read',
      "decision" text check ("decision" in ('allowed', 'pending_approval', 'blocked_policy', 'blocked_store_revoked', 'blocked_scope', 'rate_limited', 'error')) not null default 'allowed',
      "sanitized_args" jsonb null,
      "result_summary" text null,
      "duration_ms" integer not null default 0,
      "ip_hash" text null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null,
      constraint "mcp_audit_log_pkey" primary key ("id")
    );`)
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_mcp_audit_store_created" ON "mcp_audit_log" ("store_id", "created_at" DESC) WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_mcp_audit_grant_created" ON "mcp_audit_log" ("grant_id", "created_at" DESC) WHERE deleted_at IS NULL;`
    )
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "mcp_audit_log" cascade;`)
    this.addSql(`drop table if exists "mcp_pending_action" cascade;`)
    this.addSql(`drop table if exists "mcp_client_grant" cascade;`)
    this.addSql(`drop table if exists "mcp_oauth_auth_code" cascade;`)
    this.addSql(`drop table if exists "mcp_oauth_client" cascade;`)
    this.addSql(`drop table if exists "mcp_store_authorization" cascade;`)
  }
}
