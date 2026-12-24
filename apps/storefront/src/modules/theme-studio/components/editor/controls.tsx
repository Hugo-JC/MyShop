"use client"

import { thumbnailAssetSrc } from "@modules/theme-studio/lib/thumbnail-assets"
import { Check, ChevronLeft, X, type LucideIcon } from "lucide-react"
import React from "react"

export const inputClass =
  "h-10 w-full rounded-xl border border-[var(--ed-line-strong)] bg-[var(--ed-panel)] px-3.5 text-[12.5px] text-[var(--ed-ink)] shadow-[0_1px_2px_rgba(23,33,28,0.03)] outline-none transition placeholder:text-[var(--ed-subtle)] focus:border-[#2f66f5] focus:ring-[3px] focus:ring-[#2f66f5]/15"

export function PanelHeader({
  icon: Icon,
  title,
  subtitle,
  onBack,
  backLabel = "Estrutura",
  onClose,
  closeLabel = "Fechar definições",
}: {
  icon?: LucideIcon
  title: string
  subtitle?: string
  onBack?: () => void
  backLabel?: string
  onClose?: () => void
  closeLabel?: string
}) {
  return (
    <div className="flex h-[64px] shrink-0 items-center gap-2.5 border-b border-[var(--ed-line)] bg-[var(--ed-panel)] px-3.5">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label={`Voltar a ${backLabel}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel)] text-[var(--ed-ink-soft)] transition-colors hover:bg-[var(--ed-panel-soft)] hover:text-[var(--ed-ink)]"
        >
          <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={2} />
        </button>
      )}

      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {Icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ed-select-soft)] text-[var(--ed-select)]">
            <Icon className="h-[17px] w-[17px]" strokeWidth={1.9} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          {onBack && (
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[var(--ed-subtle)]">
              {backLabel}
            </p>
          )}
          <h2 className="truncate text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--ed-ink)]">
            {title}
          </h2>
          {subtitle && (
            <p className="truncate text-[11px] text-[var(--ed-muted)]">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--ed-muted)] transition-colors hover:bg-[var(--ed-panel-soft)] hover:text-[var(--ed-ink)]"
        >
          <X className="h-[17px] w-[17px]" />
        </button>
      )}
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
    <label className="flex flex-col gap-2">
      <span className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-[var(--ed-ink-soft)]">
          {label}
        </span>
        {count && (
          <span className="text-[10.5px] tabular-nums text-[var(--ed-subtle)]">
            {count}
          </span>
        )}
      </span>
      {children}
      {hint && (
        <span className="text-[11px] leading-relaxed text-[var(--ed-muted)]">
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
      className="w-full resize-none rounded-xl border border-[var(--ed-line-strong)] bg-[var(--ed-panel)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--ed-ink)] shadow-[0_1px_2px_rgba(23,33,28,0.03)] outline-none transition placeholder:text-[var(--ed-subtle)] focus:border-[#2f66f5] focus:ring-[3px] focus:ring-[#2f66f5]/15"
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
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
        checked
          ? "border-[var(--ed-brand)] bg-[var(--ed-brand)]"
          : "border-[var(--ed-line-strong)] bg-[#e7ebe7]"
      }`}
    >
      <span
        className={`absolute left-[3px] top-1/2 h-[18px] w-[18px] -translate-y-1/2 rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.3)] transition-transform ${
          checked ? "translate-x-[20px]" : "translate-x-0"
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
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] px-3.5 py-3">
      <div className="min-w-0">
        <div className="text-[12.5px] font-semibold text-[var(--ed-ink)]">
          {label}
        </div>
        {description && (
          <div className="mt-1 text-[11px] leading-relaxed text-[var(--ed-muted)]">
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
      className="flex items-center rounded-xl border border-[var(--ed-line)] bg-[var(--ed-panel-soft)] p-1"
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
            className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-[11.5px] font-semibold transition-all ${
              active
                ? "bg-[var(--ed-panel)] text-[var(--ed-ink)] shadow-[0_1px_4px_rgba(23,33,28,0.12)]"
                : "text-[var(--ed-muted)] hover:text-[var(--ed-ink)]"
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
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-[var(--ed-ink-soft)]">
          {label}
        </span>
        <span className="rounded-lg border border-[var(--ed-line)] bg-[var(--ed-panel)] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[var(--ed-ink)]">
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
          background: `linear-gradient(to right, #1e6b47 0%, #1e6b47 ${percent}%, #dfe5df ${percent}%, #dfe5df 100%)`,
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
    <div className="flex flex-col gap-2.5">
      <span className="text-[12px] font-semibold text-[var(--ed-ink-soft)]">
        {label}
      </span>
      <div className="grid grid-cols-2 gap-2.5">
        {options.map((option) => {
          const active = option.src === value
          return (
            <button
              key={option.src}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.src)}
              className={`group relative aspect-[4/3] overflow-hidden rounded-[14px] border-2 bg-[var(--ed-panel-soft)] text-left outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#2f66f5] focus-visible:ring-offset-2 ${
                active
                  ? "border-[#2f66f5] shadow-[0_0_0_3px_rgba(47,102,245,0.14)]"
                  : "border-transparent hover:border-[var(--ed-line-strong)]"
              }`}
            >
              <img
                src={thumbnailAssetSrc(option.src)}
                alt=""
                loading="lazy"
                decoding="async"
                width={800}
                height={400}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-2.5 pb-2 pt-6 text-[10px] font-semibold text-white">
                {option.label}
              </span>
              {active && (
                <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#2f66f5] text-white shadow-[0_4px_10px_-2px_rgba(47,102,245,0.7)]">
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
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--ed-ink-soft)] transition-colors hover:bg-[var(--ed-panel-soft)] hover:text-[var(--ed-ink)] disabled:cursor-not-allowed disabled:opacity-30 ${className}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  )
}
