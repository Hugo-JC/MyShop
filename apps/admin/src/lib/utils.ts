import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatMoney(
  amount: number | null | undefined,
  currencyCode = "aoa"
): string {
  const value = typeof amount === "number" && Number.isFinite(amount) ? amount : 0
  const code = currencyCode.toUpperCase()

  if (code === "AOA") {
    const formatted = new Intl.NumberFormat("pt-AO", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
    return `Kz ${formatted}`
  }

  try {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return `${code} ${value.toFixed(2)}`
  }
}

export function formatDate(input?: string | Date | null): string {
  if (!input) return "—"
  const date = typeof input === "string" ? new Date(input) : input
  if (Number.isNaN(date.getTime())) return "—"
  return new Intl.DateTimeFormat("pt-PT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function formatShortDate(input?: string | Date | null): string {
  if (!input) return "—"
  const date = typeof input === "string" ? new Date(input) : input
  if (Number.isNaN(date.getTime())) return "—"
  return new Intl.DateTimeFormat("pt-PT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date)
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}
