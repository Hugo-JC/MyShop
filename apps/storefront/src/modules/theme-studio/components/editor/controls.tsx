"use client"

import { Check, X, type LucideIcon } from "lucide-react"
import React from "react"

export const inputClass =
  "h-9 w-full rounded-xl border border-[#E4E4E8] bg-white px-3 text-[12.5px] text-[#18181B] outline-none transition placeholder:text-[#A1A1AA] focus:border-[#2F6BFF] focus:ring-2 focus:ring-[#2F6BFF]/10"

export function PanelHeader({
  icon: Icon,
  title,
  subtitle,
  onClose,
  closeLabel = "Fechar definições",
}: {
  icon?: LucideIcon
  title: string
  subtitle?: string
  onClose: () => void
  closeLabel?: string
}) {
  return (
    <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[#ECECEF] px-4">
      <div className="flex min-w-0 items-center gap-2">
        {Icon && <Icon className="h-4 w-4 shrink-0 text-[#52525B]" />}
        <div className="min-w-0">
          <h2 className="truncate text-[13px] font-semibold tracking-[-0.01em] text-[#18181B]">
            {title}
          </h2>
          {subtitle && (
            <p className="truncate text-[10.5px] text-[#8A8A94]">{subtitle}</p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#52525B] transition-colors hover:bg-[#F3F3F5] hover:text-[#18181B]"
      >
        <X className="h-[17px] w-[17px]" />
      </button>
    </div>
  )
}

export function Field({
  label,
  hint,
  count,
  children,
}: {
  label: string
  hint?: string
  count?: string
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-[#3F3F46]">
          {label}
        </span>
        {count && (
          <span className="text-[10px] tabular-nums text-[#A1A1AA]">
            {count}
          </span>
        )}
      </span>
      {children}
      {hint && (
        <span className="text-[10.5px] leading-relaxed text-[#8A8A94]">
          {hint}
        </span>
      )}
    </label>
  )
}

export function TextInput({
  value,
  onChange,
  placeholder,
  maxLength,
  type = "text",
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  maxLength?: number
  type?: "text" | "url"
}) {
  return (
    <input
      type={type}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className={inputClass}
    />
  )
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 3,
  maxLength,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
  maxLength?: number
}) {
  return (
    <textarea
      value={value}
      rows={rows}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className="w-full resize-none rounded-xl border border-[#E4E4E8] bg-white px-3 py-2.5 text-[12.5px] leading-relaxed text-[#18181B] outline-none transition placeholder:text-[#A1A1AA] focus:border-[#2F6BFF] focus:ring-2 focus:ring-[#2F6BFF]/10"
    />
  )
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors ${
        checked ? "bg-[#2F6BFF]" : "bg-[#D4D4D8]"
      }`}
    >
      <span
        className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-transform ${
          checked ? "translate-x-[19px]" : "translate-x-[3px]"
        }`}
      />
    </button>
  )
}

export function SwitchRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-[#ECECEF] bg-white px-3.5 py-3">
      <div className="min-w-0">
        <div className="text-[12px] font-medium text-[#27272A]">{label}</div>
        {description && (
          <div className="mt-0.5 text-[10.5px] leading-relaxed text-[#8A8A94]">
            {description}
          </div>
        )}
      </div>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T
  options: Array<{ value: T; label: string; icon?: LucideIcon }>
  onChange: (value: T) => void
  ariaLabel: string
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex items-center rounded-xl bg-[#F2F2F4] p-0.5"
    >
      {options.map((option) => {
        const Icon = option.icon
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2 text-[11.5px] font-semibold transition-all ${
              active
                ? "bg-white text-[#18181B] shadow-[0_1px_3px_rgba(16,24,40,0.14)]"
                : "text-[#71717A] hover:text-[#27272A]"
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (value: number) => void
}) {
  const percent = ((value - min) / Math.max(1, max - min)) * 100
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-[#3F3F46]">
          {label}
        </span>
        <span className="rounded-lg border border-[#E4E4E8] bg-white px-2 py-1 text-[11px] font-semibold tabular-nums text-[#27272A]">
          {value}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
        className="theme-studio-range h-1.5 w-full cursor-pointer appearance-none rounded-full"
        style={{
          background: `linear-gradient(to right, #18181B 0%, #18181B ${percent}%, #E4E4E8 ${percent}%, #E4E4E8 100%)`,
        }}
      />
    </div>
  )
}

export function ImagePicker({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Array<{ src: string; label: string }>
  value: string
  onChange: (src: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[11.5px] font-medium text-[#3F3F46]">{label}</span>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const active = option.src === value
          return (
            <button
              key={option.src}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.src)}
              className={`group relative aspect-[4/3] overflow-hidden rounded-xl border-2 bg-[#F2F2F4] text-left outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#2F6BFF] focus-visible:ring-offset-2 ${
                active
                  ? "border-[#2F6BFF] shadow-[0_0_0_3px_rgba(47,107,255,0.12)]"
                  : "border-transparent hover:border-[#D6D6DB]"
              }`}
            >
              <img
                src={option.src}
                alt=""
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-1.5 pt-5 text-[9.5px] font-medium text-white">
                {option.label}
              </span>
              {active && (
                <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#2F6BFF] text-white shadow">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function IconButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  className = "",
}: {
  icon: LucideIcon
  label: string
  onClick: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#52525B] transition-colors hover:bg-[#F3F3F5] hover:text-[#18181B] disabled:cursor-not-allowed disabled:opacity-30 ${className}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  )
}
