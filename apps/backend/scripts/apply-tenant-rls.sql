-- Opt-in, idempotent PostgreSQL Row-Level Security (RLS) blueprint for MyShop custom tables.
--
-- IMPORTANT:
--   1. Do NOT run this automatically as a migration before your application database
--      connections explicitly set transaction-local context:
--        SET LOCAL app.current_store_id = '<store_id>';
--      Or for privileged admin/migration/system jobs:
--        SET LOCAL app.rls_bypass = 'on';
--   2. Enabling FORCE ROW LEVEL SECURITY also applies to the table owner role.
--      Test on staging first and ensure a separate migration/admin role can bypass when needed.
--   3. Compatible with PgBouncer transaction pooling because SET LOCAL is scoped to each transaction.

BEGIN;

CREATE OR REPLACE FUNCTION myshop_tenant_context_allowed(row_store_id text)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    current_setting('app.rls_bypass', true) = 'on'
    OR (
      NULLIF(current_setting('app.current_store_id', true), '') IS NOT NULL
      AND row_store_id = current_setting('app.current_store_id', true)
    );
$$;

-- myshop_store (tenant root keyed on id)
ALTER TABLE IF EXISTS myshop_store ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS myshop_store_tenant_isolation ON myshop_store;
CREATE POLICY myshop_store_tenant_isolation ON myshop_store
  USING (myshop_tenant_context_allowed(id))
  WITH CHECK (myshop_tenant_context_allowed(id));

-- store_domain
ALTER TABLE IF EXISTS store_domain ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS store_domain_tenant_isolation ON store_domain;
CREATE POLICY store_domain_tenant_isolation ON store_domain
  USING (myshop_tenant_context_allowed(store_id))
  WITH CHECK (myshop_tenant_context_allowed(store_id));

-- theme_installation
ALTER TABLE IF EXISTS theme_installation ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS theme_installation_tenant_isolation ON theme_installation;
CREATE POLICY theme_installation_tenant_isolation ON theme_installation
  USING (myshop_tenant_context_allowed(store_id))
  WITH CHECK (myshop_tenant_context_allowed(store_id));

-- theme_publication
ALTER TABLE IF EXISTS theme_publication ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS theme_publication_tenant_isolation ON theme_publication;
CREATE POLICY theme_publication_tenant_isolation ON theme_publication
  USING (myshop_tenant_context_allowed(store_id))
  WITH CHECK (myshop_tenant_context_allowed(store_id));

-- wishlist
ALTER TABLE IF EXISTS wishlist ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS wishlist_tenant_isolation ON wishlist;
CREATE POLICY wishlist_tenant_isolation ON wishlist
  USING (myshop_tenant_context_allowed(store_id))
  WITH CHECK (myshop_tenant_context_allowed(store_id));

-- wishlist_item (inherits isolation from parent wishlist)
ALTER TABLE IF EXISTS wishlist_item ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS wishlist_item_tenant_isolation ON wishlist_item;
CREATE POLICY wishlist_item_tenant_isolation ON wishlist_item
  USING (
    current_setting('app.rls_bypass', true) = 'on'
    OR EXISTS (
      SELECT 1
      FROM wishlist w
      WHERE w.id = wishlist_item.wishlist_id
        AND myshop_tenant_context_allowed(w.store_id)
    )
  )
  WITH CHECK (
    current_setting('app.rls_bypass', true) = 'on'
    OR EXISTS (
      SELECT 1
      FROM wishlist w
      WHERE w.id = wishlist_item.wishlist_id
        AND myshop_tenant_context_allowed(w.store_id)
    )
  );

-- mcp_store_authorization
ALTER TABLE IF EXISTS mcp_store_authorization ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mcp_store_authorization_tenant_isolation ON mcp_store_authorization;
CREATE POLICY mcp_store_authorization_tenant_isolation ON mcp_store_authorization
  USING (myshop_tenant_context_allowed(store_id))
  WITH CHECK (myshop_tenant_context_allowed(store_id));

-- mcp_pending_action
ALTER TABLE IF EXISTS mcp_pending_action ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mcp_pending_action_tenant_isolation ON mcp_pending_action;
CREATE POLICY mcp_pending_action_tenant_isolation ON mcp_pending_action
  USING (myshop_tenant_context_allowed(store_id))
  WITH CHECK (myshop_tenant_context_allowed(store_id));

-- mcp_audit_log
ALTER TABLE IF EXISTS mcp_audit_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mcp_audit_log_tenant_isolation ON mcp_audit_log;
CREATE POLICY mcp_audit_log_tenant_isolation ON mcp_audit_log
  USING (myshop_tenant_context_allowed(store_id))
  WITH CHECK (myshop_tenant_context_allowed(store_id));

COMMIT;
