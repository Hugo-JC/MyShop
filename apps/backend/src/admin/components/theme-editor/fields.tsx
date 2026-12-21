/**
 * Shopify-style editor field primitives for the theme editor side panel.
 * Label on the left, control on the right, compact 13px type, segmented
 * controls on a grey track, sliders with a number + unit box, black switches
 * and colour fields with a swatch. Styles live in styles/shopify-theme.css
 * under "Theme editor".
 */
import { useId, useState, type ReactNode } from "react"
import { ChevronDown, Info, Unfold } from "../icons"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { Switch } from "../ui/switch"

/** Titled group of fields, separated from the next one by a hairline. */
export const TeGroup = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="te-group">
    {title && <h3 className="te-group__title">{title}</h3>}
    <div className="te-group__body">{children}</div>
  </section>
)

/** Label left, control right (Shopify inline field). */
export const TeRow = ({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: string
  children: ReactNode
}) => (
  <div className="te-row">
    <label className="te-row__label" htmlFor={htmlFor}>
      {label}
    </label>
    <div className="te-row__control">{children}</div>
    {hint && <p className="te-row__hint">{hint}</p>}
  </div>
)

/** Label above a full-width control (text, textarea, link…). */
export const TeStack = ({
  label,
  htmlFor,
  hint,
  error,
  trailing,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: string
  error?: string | null
  trailing?: ReactNode
  children: ReactNode
}) => (
  <div className="te-stack">
    <div className="te-stack__head">
      <label className="te-row__label" htmlFor={htmlFor}>
        {label}
      </label>
      {trailing}
    </div>
    {children}
    {error ? <p className="te-row__error">{error}</p> : hint ? <p className="te-row__hint">{hint}</p> : null}
  </div>
)

export const TeInput = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} className={`te-input ${props.className ?? ""}`} />
)

export const TeTextarea = (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea {...props} className={`te-input te-textarea ${props.className ?? ""}`} />
)

export const TeSwitchRow = ({
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) => {
  const id = useId()
  return (
    <div className="te-row te-row--switch">
      <label className="te-row__label" htmlFor={id}>
        {label}
      </label>
      <div className="te-row__control te-row__control--end">
        <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} className="te-switch" />
      </div>
      {hint && <p className="te-row__hint">{hint}</p>}
    </div>
  )
}

export function TeSegmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
  ariaLabel: string
}) {
  return (
    <div className="te-segmented" role="radiogroup" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          className="te-segmented__option"
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

export function TeSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
  ariaLabel: string
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger aria-label={ariaLabel} className="te-select">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="te-select-content">
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Unfold glyph used as the select affordance (kept for custom triggers). */
export const TeSelectIcon = () => <Unfold className="te-select__icon" aria-hidden="true" />

export const TeSlider = ({
  value,
  min,
  max,
  step = 1,
  unit = "px",
  ariaLabel,
  onChange,
}: {
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  ariaLabel: string
  onChange: (value: number) => void
}) => {
  const clamp = (n: number) => Math.min(max, Math.max(min, n))
  const pct = ((clamp(value) - min) / (max - min || 1)) * 100
  return (
    <div className="te-slider">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamp(value)}
        aria-label={ariaLabel}
        onChange={(e) => onChange(Number(e.target.value))}
        className="te-slider__range"
        style={{ ["--te-fill" as string]: `${pct}%` }}
      />
      <label className="te-slider__box">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={`${ariaLabel} (${unit})`}
          onChange={(e) => {
            const n = Number(e.target.value)
            if (!Number.isNaN(n)) onChange(clamp(n))
          }}
        />
        <span aria-hidden="true">{unit}</span>
      </label>
    </div>
  )
}

const HEX = /^#([0-9a-f]{6})$/i

export const TeColor = ({
  value,
  label,
  onChange,
}: {
  value: string
  label: string
  onChange: (value: string) => void
}) => {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? value
  return (
    <div className="te-color">
      <label className="te-color__swatch" style={{ backgroundColor: HEX.test(value) ? value : "#ffffff" }}>
        <input
          type="color"
          aria-label={label}
          value={HEX.test(value) ? value : "#ffffff"}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <input
        type="text"
        className="te-color__hex"
        aria-label={`${label} (hexadecimal)`}
        value={shown.toUpperCase()}
        spellCheck={false}
        onChange={(e) => {
          const next = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`
          setDraft(next)
          if (HEX.test(next)) onChange(next.toLowerCase())
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  )
}

/** Palette swatches row (top of "Paleta de cores"). */
export const TeSwatches = ({
  items,
  onChange,
}: {
  items: ReadonlyArray<{ key: string; label: string; value: string }>
  onChange: (key: string, value: string) => void
}) => (
  <div className="te-swatches">
    {items.map((it) => (
      <label key={it.key} className="te-swatches__item" title={`${it.label} · ${it.value.toUpperCase()}`} style={{ backgroundColor: it.value }}>
        <input type="color" aria-label={it.label} value={HEX.test(it.value) ? it.value : "#ffffff"} onChange={(e) => onChange(it.key, e.target.value)} />
      </label>
    ))}
  </div>
)

/** Inline note (replaces the big Medusa Alert boxes). */
export const TeNote = ({ children }: { children: ReactNode }) => (
  <p className="te-note">
    <Info className="te-note__icon" aria-hidden="true" />
    <span>{children}</span>
  </p>
)

/** Collapsible row used by "Configurações do tema". */
export const TeAccordion = ({
  title,
  icon,
  open,
  onToggle,
  children,
}: {
  title: string
  icon?: ReactNode
  open: boolean
  onToggle: () => void
  children: ReactNode
}) => {
  const id = useId()
  return (
    <div className="te-accordion" data-open={open || undefined}>
      <button type="button" className="te-accordion__trigger" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        {icon && <span className="te-accordion__icon">{icon}</span>}
        <span className="te-accordion__title">{title}</span>
        <ChevronDown className="te-accordion__chevron" aria-hidden="true" />
      </button>
      {open && (
        <div id={id} className="te-accordion__panel">
          {children}
        </div>
      )}
    </div>
  )
}

/** Image field: thumbnail + URL + upload button. */
export const TeImageField = ({
  label,
  value,
  uploading,
  accept = "image/png,image/jpeg,image/webp",
  uploadLabel = "Carregar",
  onChange,
  onUpload,
  preview,
}: {
  label: string
  value: string
  uploading?: boolean
  accept?: string
  uploadLabel?: string
  onChange: (value: string) => void
  onUpload: (file: File | null) => void
  preview?: string | null
}) => (
  <div className="te-stack">
    <div className="te-stack__head">
      <span className="te-row__label">{label}</span>
    </div>
    <div className="te-image">
      <div className="te-image__thumb" aria-hidden="true">
        {preview ? <img src={preview} alt="" /> : <span>Sem imagem</span>}
      </div>
      <div className="te-image__actions">
        <label className="te-btn te-btn--secondary">
          {uploading ? "A enviar…" : uploadLabel}
          <input type="file" accept={accept} className="te-visually-hidden" onChange={(e) => onUpload(e.target.files?.[0] ?? null)} />
        </label>
        {value && (
          <button type="button" className="te-btn te-btn--ghost" onClick={() => onChange("")}>
            Remover
          </button>
        )}
      </div>
    </div>
    <TeInput value={value} placeholder="https://… ou /images/…" aria-label={`${label} (URL)`} onChange={(e) => onChange(e.target.value)} />
  </div>
)
