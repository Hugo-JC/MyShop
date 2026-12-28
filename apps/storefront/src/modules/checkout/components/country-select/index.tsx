import { forwardRef, useImperativeHandle, useMemo, useRef } from "react"

import NativeSelect, {
  NativeSelectProps,
} from "@modules/common/components/native-select"
import { HttpTypes } from "@medusajs/types"

const DEFAULT_FALLBACK_COUNTRIES = [
  { value: "ao", label: "Angola" },
  { value: "pt", label: "Portugal" },
  { value: "br", label: "Brasil" },
  { value: "mz", label: "Moçambique" },
  { value: "cv", label: "Cabo Verde" },
  { value: "es", label: "Espanha" },
  { value: "gb", label: "Reino Unido" },
  { value: "us", label: "Estados Unidos" },
]

const CountrySelect = forwardRef<
  HTMLSelectElement,
  NativeSelectProps & {
    region?: HttpTypes.StoreRegion
  }
>(({ placeholder = "Country", region, defaultValue, value, ...props }, ref) => {
  const innerRef = useRef<HTMLSelectElement>(null)

  useImperativeHandle<HTMLSelectElement | null, HTMLSelectElement | null>(
    ref,
    () => innerRef.current
  )

  const countryOptions = useMemo(() => {
    const regionCountries = (region?.countries ?? [])
      .filter((country) => Boolean(country?.iso_2))
      .map((country) => ({
        value: country.iso_2!.toLowerCase(),
        label: country.display_name || country.name || country.iso_2!.toUpperCase(),
      }))

    if (regionCountries.length > 0) {
      return regionCountries
    }

    return DEFAULT_FALLBACK_COUNTRIES
  }, [region])

  return (
    <NativeSelect
      ref={innerRef}
      placeholder={placeholder}
      {...(value !== undefined ? { value } : { defaultValue })}
      {...props}
    >
      {countryOptions.map(({ value: optionValue, label }) => (
        <option key={optionValue} value={optionValue}>
          {label}
        </option>
      ))}
    </NativeSelect>
  )
})

CountrySelect.displayName = "CountrySelect"

export default CountrySelect
