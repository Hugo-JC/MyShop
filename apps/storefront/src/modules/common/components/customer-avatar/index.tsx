"use client"

import { useState } from "react"
import {
  AVATAR_PRESETS,
  type AvatarPresetId,
  type AvatarType,
  resolveEffectiveAvatar,
} from "@lib/customer-avatar"

type AvatarSize = "xs" | "sm" | "md" | "lg"

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: "w-5 h-5 text-[9px]",
  sm: "w-7 h-7 text-[11px]",
  md: "w-10 h-10 text-sm",
  lg: "w-16 h-16 text-xl",
}

export function IllustratedAvatarSvg({
  presetId,
  className = "w-full h-full",
}: {
  presetId: AvatarPresetId
  className?: string
}) {
  const preset =
    AVATAR_PRESETS.find((item) => item.id === presetId) ?? AVATAR_PRESETS[0]

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" fill={preset.bg} />
      {presetId === 1 && (
        <>
          <circle cx="52" cy="14" r="10" fill={preset.accent} opacity="0.18" />
          <path d="M12 64c2-13 10-19 20-19s18 6 20 19H12z" fill={preset.shirt} />
          <path d="M26 45h12l-6 9-6-9z" fill={preset.accent} />
          <rect x="27" y="34" width="10" height="12" rx="5" fill={preset.skin} />
          <circle cx="32" cy="28" r="12" fill={preset.skin} />
          <path
            d="M20 27c0-9 5-14 12-14s12 5 12 14c-3-4-7-6-12-6s-9 2-12 6z"
            fill={preset.hair}
          />
          <circle cx="28" cy="29" r="1.4" fill="#1F1917" />
          <circle cx="36" cy="29" r="1.4" fill="#1F1917" />
          <path
            d="M29 33.5c1.6 1.6 4.4 1.6 6 0"
            stroke="#1F1917"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {presetId === 2 && (
        <>
          <circle cx="14" cy="16" r="12" fill={preset.accent} opacity="0.14" />
          <path d="M11 64c2-13 10-19 21-19s19 6 21 19H11z" fill={preset.shirt} />
          <path d="M24 45.5c2.5 3.5 13.5 3.5 16 0" stroke="#FFFFFF" strokeWidth="2" opacity="0.85" />
          <rect x="27" y="34" width="10" height="12" rx="5" fill={preset.skin} />
          <circle cx="32" cy="27" r="12" fill={preset.skin} />
          <path
            d="M19 28c0-10 5.5-16 13-16s13 6 13 16c-1.5-5.5-5-9-10-9-3.5 0-6.5 1.8-9 4-2.8 2.4-5.2 2-7 5z"
            fill={preset.hair}
          />
          <rect x="23" y="25" width="7" height="5" rx="2" stroke="#1F2937" strokeWidth="1.5" />
          <rect x="34" y="25" width="7" height="5" rx="2" stroke="#1F2937" strokeWidth="1.5" />
          <line x1="30" y1="27.5" x2="34" y2="27.5" stroke="#1F2937" strokeWidth="1.5" />
          <path
            d="M29 33.5c1.5 1.3 4.5 1.3 6 0"
            stroke="#3B2314"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {presetId === 3 && (
        <>
          <rect x="44" y="8" width="14" height="14" rx="7" fill={preset.accent} opacity="0.16" />
          <path d="M12 64c2-13 10-19 20-19s18 6 20 19H12z" fill={preset.shirt} />
          <path d="M20 50c4 5 20 5 24 0" stroke="#E2ECE5" strokeWidth="1.8" opacity="0.6" />
          <rect x="27" y="34" width="10" height="12" rx="5" fill={preset.skin} />
          <circle cx="32" cy="27" r="12" fill={preset.skin} />
          <circle cx="22" cy="18" r="6" fill={preset.hair} />
          <circle cx="32" cy="14" r="7" fill={preset.hair} />
          <circle cx="42" cy="18" r="6" fill={preset.hair} />
          <circle cx="20" cy="25" r="5" fill={preset.hair} />
          <circle cx="44" cy="25" r="5" fill={preset.hair} />
          <circle cx="28" cy="28" r="1.4" fill="#18181B" />
          <circle cx="36" cy="28" r="1.4" fill="#18181B" />
          <path
            d="M28.5 33c1.8 1.8 5.2 1.8 7 0"
            stroke="#18181B"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {presetId === 4 && (
        <>
          <path d="M0 44c10-6 18-4 28 2L0 64V44z" fill={preset.accent} opacity="0.14" />
          <path d="M12 64c2-13 10-19 20-19s18 6 20 19H12z" fill={preset.shirt} />
          <circle cx="32" cy="49" r="3.5" fill="#F6ECD5" opacity="0.9" />
          <rect x="27" y="34" width="10" height="12" rx="5" fill={preset.skin} />
          <path
            d="M18 39c0-15 3-26 14-26s14 11 14 26c-3-2-5-3-7-3H25c-2 0-4 1-7 3z"
            fill={preset.hair}
          />
          <circle cx="32" cy="27" r="11.5" fill={preset.skin} />
          <path
            d="M21 25c2-6 7-9 12-9 4 0 8 2 10 8-4-2-9-3-13-2-4 1-7 2-9 3z"
            fill={preset.hair}
          />
          <circle cx="28" cy="28" r="1.4" fill="#2B1E16" />
          <circle cx="36" cy="28" r="1.4" fill="#2B1E16" />
          <path
            d="M29.2 33c1.3 1.4 4.3 1.4 5.6 0"
            stroke="#6B4423"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {presetId === 5 && (
        <>
          <circle cx="50" cy="46" r="11" fill={preset.accent} opacity="0.16" />
          <path d="M12 64c2-13 10-19 20-19s18 6 20 19H12z" fill={preset.shirt} />
          <path d="M25 45h14l-7 7-7-7z" fill="#ECE3EF" opacity="0.85" />
          <rect x="27" y="34" width="10" height="12" rx="5" fill={preset.skin} />
          <circle cx="32" cy="27" r="12" fill={preset.skin} />
          <path
            d="M20 26c1-8 6-13 12-13 7 0 11 5 12 13l-2 2c-1-5-4-8-10-8s-9 3-10 8l-2-2z"
            fill={preset.hair}
          />
          <circle cx="20" cy="31" r="2" fill={preset.accent} />
          <circle cx="44" cy="31" r="2" fill={preset.accent} />
          <circle cx="28" cy="28" r="1.4" fill="#1E1624" />
          <circle cx="36" cy="28" r="1.4" fill="#1E1624" />
          <path
            d="M29 33c1.6 1.5 4.4 1.5 6 0"
            stroke="#1E1624"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  )
}

export default function CustomerAvatar({
  firstName,
  lastName,
  email,
  avatarType,
  avatarPresetId,
  avatarUrl,
  size = "sm",
  className = "",
}: {
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  avatarType?: AvatarType | null
  avatarPresetId?: AvatarPresetId | null
  avatarUrl?: string | null
  size?: AvatarSize
  className?: string
}) {
  const [imgFailed, setImgFailed] = useState(false)

  const resolved = resolveEffectiveAvatar({
    first_name: firstName,
    last_name: lastName,
    email,
    avatar_type: avatarType,
    avatar_preset_id: avatarPresetId,
    avatar_url: avatarUrl,
  })

  const sizeClass = SIZE_CLASSES[size]

  if (resolved.kind === "google" && !imgFailed) {
    return (
      <span
        className={`relative inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 select-none ring-1 ring-black/10 ${sizeClass} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolved.url}
          alt={firstName ? `Avatar de ${firstName}` : "Avatar da conta"}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </span>
    )
  }

  if (resolved.kind === "preset") {
    return (
      <span
        className={`relative inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 select-none ring-1 ring-black/10 ${sizeClass} ${className}`}
      >
        <IllustratedAvatarSvg presetId={resolved.presetId} />
      </span>
    )
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full shrink-0 select-none font-semibold tracking-tight leading-none ring-1 ring-black/10 ${sizeClass} ${className}`}
      style={{ backgroundColor: resolved.bg, color: resolved.fg }}
    >
      {resolved.initials}
    </span>
  )
}
