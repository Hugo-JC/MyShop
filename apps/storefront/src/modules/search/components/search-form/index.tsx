"use client"

import { MagnifyingGlass } from "@medusajs/icons"
import { Button } from "@modules/common/components/ui"
import { useRouter } from "next/navigation"
import React, { useState } from "react"
import { useTenantSlug } from "@lib/tenant-context"

type SearchFormProps = {
  countryCode: string
  defaultValue?: string
  className?: string
}

const SearchForm: React.FC<SearchFormProps> = ({
  countryCode,
  defaultValue = "",
  className = "",
}) => {
  const router = useRouter()
  const tenantSlug = useTenantSlug()
  const [query, setQuery] = useState(defaultValue)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = query.trim()
    router.push(
      trimmed
        ? `/${tenantSlug}/${countryCode}/search?q=${encodeURIComponent(trimmed)}`
        : `/${tenantSlug}/${countryCode}/search`
    )
  }

  return (
    <form onSubmit={handleSubmit} className={`flex gap-x-2 ${className}`}>
      <div className="relative flex-1">
        <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-ui-fg-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search products..."
          className="h-10 w-full rounded-rounded border border-ui-border-base bg-white pl-10 pr-3 text-small-regular outline-none focus:border-ui-border-interactive"
        />
      </div>
      <Button type="submit" variant="primary" size="medium">
        Search
      </Button>
    </form>
  )
}

export default SearchForm
