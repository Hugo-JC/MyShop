import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { MCP_MODULE } from "../modules/mcp"
import McpModuleService from "../modules/mcp/service"
import { MYSHOP_MODULE } from "../modules/myshop"
import MyshopModuleService from "../modules/myshop/service"

type UpdatePendingActionInput = {
  id: string
  status?: "pending" | "failed" | "rejected" | "approved" | "executed" | "expired"
  decided_by_user_id?: string
  decided_at?: Date
  execution_result_json?: Record<string, unknown> | null
}

type UpdateClientGrantInput = {
  id: string
  revoked_at?: Date | null
  revoked_by?: string | null
  revoke_reason?: string | null
  refresh_token_hash?: string | null
  active_store_id?: string | null
  expires_at?: Date
  last_used_at?: Date | null
}

type CreateOauthAuthCodeInput = {
  code_hash: string
  client_id: string
  user_id: string
  redirect_uri: string
  code_challenge: string
  resource: string
  scopes: Record<string, unknown>
  allowed_store_ids: Record<string, unknown>
  expires_at: Date
  consumed_at: Date | null
}

type UpdateOauthAuthCodeInput = {
  id: string
  consumed_at?: Date | null
}

type CreateClientGrantInput = {
  grant_type: "oauth" | "pat"
  owner_user_id: string
  client_id: string
  label: string | null
  token_prefix: string | null
  token_hash: string | null
  refresh_token_hash: string | null
  refresh_family_id: string | null
  scopes: Record<string, unknown>
  allowed_store_mode: "all_authorized" | "selected"
  allowed_store_ids: Record<string, unknown>
  active_store_id: string | null
  expires_at: Date
  last_used_at?: Date | null
  revoked_at?: Date | null
  revoked_by?: string | null
  revoke_reason?: string | null
}

type CreateOauthClientInput = {
  client_id: string
  registration_type: "dcr"
  client_name: string
  redirect_uris: Record<string, unknown>
  client_uri: string | null
  logo_uri: string | null
  metadata_fetched_at: Date
  is_blocked: boolean
}

type UpdateStoreAuthorizationInput = {
  id: string
  enabled?: boolean
  access_mode?: "full" | "read_only" | "disabled"
  allowed_domains?: Record<string, unknown>
  max_bulk_items?: number
  max_discount_percent_auto?: number
  require_approval_for_publish?: boolean
  require_approval_for_delete?: boolean
  require_approval_for_finance?: boolean
  updated_by?: string
}

type CreateStoreAuthorizationInput = {
  store_id: string
  enabled: boolean
  access_mode: "full" | "read_only" | "disabled"
  allowed_domains: Record<string, unknown>
  max_bulk_items: number
  max_discount_percent_auto: number
  require_approval_for_publish: boolean
  require_approval_for_delete: boolean
  require_approval_for_finance: boolean
  updated_by: string
}

type UpdateMyshopStoreInput = {
  id: string
  owner_user_id?: string
  status?: "active" | "suspended"
  name?: string
  slug?: string
  sales_channel_id?: string | null
  default_country_code?: string
}
type NotificationInput = {
  to: string
  channel: "email" | "whatsapp"
  template: string
  data: Record<string, unknown>
}

const updatePendingActionStep = createStep(
  "update-pending-action",
  async (input: UpdatePendingActionInput, { container }) => {
    const service = container.resolve<McpModuleService>(MCP_MODULE)
    const result = await service.updateMcpPendingActions(input)
    return new StepResponse(result)
  }
)

export const updateMcpPendingActionWorkflow = createWorkflow(
  "update-mcp-pending-action",
  function (input: UpdatePendingActionInput) {
    const result = updatePendingActionStep(input)
    return new WorkflowResponse(result)
  }
)

const updateClientGrantStep = createStep(
  "update-client-grant",
  async (input: UpdateClientGrantInput, { container }) => {
    const service = container.resolve<McpModuleService>(MCP_MODULE)
    const result = await service.updateMcpClientGrants(input)
    return new StepResponse(result)
  }
)

export const updateMcpClientGrantWorkflow = createWorkflow(
  "update-mcp-client-grant",
  function (input: UpdateClientGrantInput) {
    const result = updateClientGrantStep(input)
    return new WorkflowResponse(result)
  }
)

const createOauthAuthCodeStep = createStep(
  "create-oauth-auth-code",
  async (input: CreateOauthAuthCodeInput, { container }) => {
    const service = container.resolve<McpModuleService>(MCP_MODULE)
    const result = await service.createMcpOauthAuthCodes(input)
    return new StepResponse(result)
  }
)

export const createMcpOauthAuthCodeWorkflow = createWorkflow(
  "create-mcp-oauth-auth-code",
  function (input: CreateOauthAuthCodeInput) {
    const result = createOauthAuthCodeStep(input)
    return new WorkflowResponse(result)
  }
)

const updateOauthAuthCodeStep = createStep(
  "update-oauth-auth-code",
  async (input: UpdateOauthAuthCodeInput, { container }) => {
    const service = container.resolve<McpModuleService>(MCP_MODULE)
    const result = await service.updateMcpOauthAuthCodes(input)
    return new StepResponse(result)
  }
)

export const updateMcpOauthAuthCodeWorkflow = createWorkflow(
  "update-mcp-oauth-auth-code",
  function (input: UpdateOauthAuthCodeInput) {
    const result = updateOauthAuthCodeStep(input)
    return new WorkflowResponse(result)
  }
)

const createClientGrantStep = createStep(
  "create-client-grant",
  async (input: CreateClientGrantInput, { container }) => {
    const service = container.resolve<McpModuleService>(MCP_MODULE)
    const result = await service.createMcpClientGrants(input)
    return new StepResponse(result)
  }
)

export const createMcpClientGrantWorkflow = createWorkflow(
  "create-mcp-client-grant",
  function (input: CreateClientGrantInput) {
    const result = createClientGrantStep(input)
    return new WorkflowResponse(result)
  }
)

const createOauthClientStep = createStep(
  "create-oauth-client",
  async (input: CreateOauthClientInput, { container }) => {
    const service = container.resolve<McpModuleService>(MCP_MODULE)
    const result = await service.createMcpOauthClients(input)
    return new StepResponse(result)
  }
)

export const createMcpOauthClientWorkflow = createWorkflow(
  "create-mcp-oauth-client",
  function (input: CreateOauthClientInput) {
    const result = createOauthClientStep(input)
    return new WorkflowResponse(result)
  }
)

type UpsertStoreAuthorizationInput =
  | { existingId: string; payload: Omit<UpdateStoreAuthorizationInput, "id"> }
  | { existingId: null; payload: CreateStoreAuthorizationInput }

const upsertStoreAuthorizationStep = createStep(
  "upsert-store-authorization",
  async (input: UpsertStoreAuthorizationInput, { container }) => {
    const service = container.resolve<McpModuleService>(MCP_MODULE)
    if (input.existingId) {
      const result = await service.updateMcpStoreAuthorizations({
        id: input.existingId,
        ...input.payload,
      })
      return new StepResponse(result)
    }
    const result = await service.createMcpStoreAuthorizations(input.payload)
    return new StepResponse(result)
  }
)

export const upsertMcpStoreAuthorizationWorkflow = createWorkflow(
  "upsert-mcp-store-authorization",
  function (input: UpsertStoreAuthorizationInput) {
    const result = upsertStoreAuthorizationStep(input)
    return new WorkflowResponse(result)
  }
)

const updateMyshopStoreMutationStep = createStep(
  "update-myshop-store-mutation",
  async (input: UpdateMyshopStoreInput, { container }) => {
    const service = container.resolve<MyshopModuleService>(MYSHOP_MODULE)
    const result = await service.updateMyshopStores(input)
    return new StepResponse(result)
  }
)

export const updateMyshopStoreMutationWorkflow = createWorkflow(
  "update-myshop-store-mutation",
  function (input: UpdateMyshopStoreInput) {
    const result = updateMyshopStoreMutationStep(input)
    return new WorkflowResponse(result)
  }
)

const createNotificationStep = createStep(
  "create-notification",
  async (input: NotificationInput, { container }) => {
    const service = container.resolve<{
      createNotifications: (payload: NotificationInput) => Promise<unknown>
    }>(Modules.NOTIFICATION)
    const result = await service.createNotifications(input)
    return new StepResponse(result)
  }
)

export const createAdminNotificationWorkflow = createWorkflow(
  "create-admin-notification",
  function (input: NotificationInput) {
    const result = createNotificationStep(input)
    return new WorkflowResponse(result)
  }
)

type MoveProductStoreInput = {
  product_id: string
  sales_channel_id: string
  dismiss_sales_channel_ids: string[]
  create_link: boolean
}

const moveProductStoreStep = createStep(
  "move-product-store",
  async (input: MoveProductStoreInput, { container }) => {
    const link = container.resolve(ContainerRegistrationKeys.LINK)
    if (input.dismiss_sales_channel_ids.length) {
      await link.dismiss(
        input.dismiss_sales_channel_ids.map((sales_channel_id) => ({
          [Modules.PRODUCT]: { product_id: input.product_id },
          [Modules.SALES_CHANNEL]: { sales_channel_id },
        }))
      )
    }
    if (input.create_link) {
      await link.create({
        [Modules.PRODUCT]: { product_id: input.product_id },
        [Modules.SALES_CHANNEL]: { sales_channel_id: input.sales_channel_id },
      })
    }
  }
)

export const moveProductStoreWorkflow = createWorkflow(
  "move-product-store",
  function (input: MoveProductStoreInput) {
    moveProductStoreStep(input)
    return new WorkflowResponse({ ok: true })
  }
)
