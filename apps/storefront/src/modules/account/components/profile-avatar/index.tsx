"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import { updateCustomer } from "@lib/data/customer"
import {
  AVATAR_PRESETS,
  type AvatarPresetId,
  type AvatarType,
  dispatchAuthUpdated,
  extractCustomerAvatarMeta,
  getCustomerInitials,
  getInitialsPalette,
} from "@lib/customer-avatar"
import CustomerAvatar, {
  IllustratedAvatarSvg,
} from "@modules/common/components/customer-avatar"

type Props = {
  customer: HttpTypes.StoreCustomer
}

export default function ProfileAvatar({ customer }: Props) {
  const router = useRouter()
  const existingMeta = (customer.metadata ?? {}) as Record<string, unknown>
  const initialMeta = extractCustomerAvatarMeta(existingMeta)

  const [avatarType, setAvatarType] = useState<AvatarType>(
    initialMeta.avatar_type ??
      (initialMeta.avatar_url
        ? "google"
        : initialMeta.avatar_preset_id
          ? "preset"
          : "initials")
  )
  const [presetId, setPresetId] = useState<AvatarPresetId>(
    initialMeta.avatar_preset_id ?? 1
  )
  const [isSaving, setIsSaving] = useState(false)
  const [status, setStatus] = useState<{
    kind: "success" | "error"
    message: string
  } | null>(null)

  const initials = getCustomerInitials(
    customer.first_name,
    customer.last_name,
    customer.email
  )
  const palette = getInitialsPalette(customer.email || initials)

  const saveSelection = async (
    nextType: AvatarType,
    nextPresetId?: AvatarPresetId
  ) => {
    setAvatarType(nextType)
    if (nextPresetId) {
      setPresetId(nextPresetId)
    }
    setIsSaving(true)
    setStatus(null)

    try {
      await updateCustomer({
        metadata: {
          ...existingMeta,
          avatar_type: nextType,
          avatar_preset_id: nextPresetId ?? presetId,
        },
      })
      dispatchAuthUpdated()
      router.refresh()
      setStatus({ kind: "success", message: "Foto de perfil atualizada." })
    } catch {
      setStatus({
        kind: "error",
        message: "Não foi possível guardar a foto de perfil.",
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="w-full" data-testid="profile-avatar-editor">
      <div className="flex flex-col sm:flex-row sm:items-center gap-5">
        <CustomerAvatar
          firstName={customer.first_name}
          lastName={customer.last_name}
          email={customer.email}
          avatarType={avatarType}
          avatarPresetId={presetId}
          avatarUrl={initialMeta.avatar_url}
          size="lg"
        />

        <div className="flex flex-col gap-1 min-w-0">
          <h2 className="text-sm font-semibold text-ui-fg-base uppercase tracking-wide">
            Foto de perfil
          </h2>
          <p className="text-sm text-ui-fg-subtle">
            Escolha um dos 5 avatares ilustrados ou use as suas iniciais ({initials}).
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {initialMeta.avatar_url && (
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void saveSelection("google")}
            className={`group flex flex-col items-center gap-1.5 rounded-xl p-1.5 transition-all duration-150 ${
              avatarType === "google"
                ? "ring-2 ring-ui-fg-base ring-offset-2"
                : "ring-1 ring-ui-border-base hover:ring-ui-fg-muted"
            }`}
            aria-label="Usar foto do Google"
          >
            <CustomerAvatar
              firstName={customer.first_name}
              lastName={customer.last_name}
              email={customer.email}
              avatarType="google"
              avatarUrl={initialMeta.avatar_url}
              size="md"
            />
            <span className="text-[11px] font-medium text-ui-fg-subtle whitespace-nowrap">
              Google
            </span>
          </button>
        )}

        <button
          type="button"
          disabled={isSaving}
          onClick={() => void saveSelection("initials")}
          className={`flex flex-col items-center gap-1.5 rounded-xl p-1.5 transition-all duration-150 ${
            avatarType === "initials"
              ? "ring-2 ring-ui-fg-base ring-offset-2"
              : "ring-1 ring-ui-border-base hover:ring-ui-fg-muted"
          }`}
          aria-label={`Usar iniciais ${initials}`}
        >
          <span
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-sm font-semibold ring-1 ring-black/10"
            style={{ backgroundColor: palette.bg, color: palette.fg }}
          >
            {initials}
          </span>
          <span className="text-[11px] font-medium text-ui-fg-subtle whitespace-nowrap">
            Iniciais
          </span>
        </button>

        {AVATAR_PRESETS.map((preset) => {
          const isSelected =
            avatarType === "preset" && presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              disabled={isSaving}
              onClick={() => void saveSelection("preset", preset.id)}
              className={`flex flex-col items-center gap-1.5 rounded-xl p-1.5 transition-all duration-150 ${
                isSelected
                  ? "ring-2 ring-ui-fg-base ring-offset-2"
                  : "ring-1 ring-ui-border-base hover:ring-ui-fg-muted"
              }`}
              aria-label={`Selecionar avatar ${preset.label}`}
            >
              <span className="w-10 h-10 rounded-full overflow-hidden ring-1 ring-black/10 block">
                <IllustratedAvatarSvg presetId={preset.id} />
              </span>
              <span className="text-[11px] font-medium text-ui-fg-subtle whitespace-nowrap">
                {preset.label}
              </span>
            </button>
          )
        })}
      </div>

      {status && (
        <p
          className={`mt-3 text-xs font-medium ${
            status.kind === "success" ? "text-emerald-700" : "text-rose-600"
          }`}
          role="status"
        >
          {status.message}
        </p>
      )}
    </div>
  )
}
