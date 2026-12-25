export declare const STORE_SLUG_MIN_LENGTH: number
export declare const STORE_SLUG_MAX_LENGTH: number
export declare const STORE_SLUG_PATTERN: RegExp
export declare const RESERVED_STORE_SLUGS: ReadonlySet<string>
export declare const RESERVED_TENANT_SLUGS: ReadonlySet<string>
export declare const STORE_NAME_MIN_LENGTH: number
export declare const STORE_NAME_MAX_LENGTH: number

export declare function normalizeStoreNameKey(raw: string | null | undefined): string
export declare function normalizeStoreNameDisplay(raw: string | null | undefined): string
export declare function hasUppercaseLetters(raw: string | null | undefined): boolean

export declare function findDuplicateStoreName<T extends { id: string; name: string }>(
  candidateName: string,
  stores: Iterable<T>,
  excludeStoreId?: string
): T | null

export declare function normalizeStoreSlug(raw: string | null | undefined): string
export declare function isReservedStoreSlug(raw: string | null | undefined): boolean
export declare function isReservedTenantSlug(value?: string | null): boolean
export declare function normalizeTenantSlug(value?: string | null): string | null
export declare function isValidTenantSlug(value: string): boolean

export type SlugValidationResult =
  | { valid: true; normalized: string }
  | {
      valid: false
      normalized: string
      code: "invalid_format" | "reserved" | "uppercase_not_allowed"
      reason: string
    }

export declare function validateStoreSlug(
  raw: string,
  options?: { strictLowercase?: boolean }
): SlugValidationResult

export type ExplicitSlugValidation =
  | { valid: true; normalized: string }
  | {
      valid: false
      code: "uppercase_not_allowed" | "invalid_format" | "reserved"
      reason: string
      suggested: string
    }

export declare function validateExplicitStoreSlug(raw: string): ExplicitSlugValidation
export declare function slugifyStoreName(rawName: string): string
export declare function deriveUniqueStoreSlug(
  rawName: string,
  existingSlugs: Iterable<string>
): string
