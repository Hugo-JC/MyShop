"use client"

import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Transition,
} from "@headlessui/react"
import { Fragment, useEffect, useMemo, useState } from "react"
import ReactCountryFlag from "react-country-flag"

import { updateRegion } from "@lib/data/cart"
import { useTenantSlug } from "@lib/tenant-context"
import { StateType } from "@lib/hooks/use-toggle-state"
import { HttpTypes } from "@medusajs/types"
import { useParams, usePathname } from "next/navigation"

type CountryOption = {
  country: string
  region: string
  label: string
}

type CountrySelectProps = {
  toggleState: StateType
  regions: HttpTypes.StoreRegion[]
}

const CountrySelect = ({ toggleState, regions }: CountrySelectProps) => {
  const [current, setCurrent] = useState<CountryOption | undefined>(undefined)

  const { countryCode } = useParams<{ countryCode?: string }>()
  const tenantSlug = useTenantSlug()
  const pathname = usePathname() || "/"
  const canonicalPrefix =
    tenantSlug && countryCode ? `/${tenantSlug}/${countryCode}` : ""
  const legacyPrefix = countryCode ? `/${countryCode}` : ""
  const currentPath = canonicalPrefix && pathname.startsWith(canonicalPrefix)
    ? pathname.slice(canonicalPrefix.length)
    : legacyPrefix && pathname.startsWith(legacyPrefix)
      ? pathname.slice(legacyPrefix.length)
      : pathname === "/"
        ? ""
        : pathname

  const { state, close } = toggleState

  const options = useMemo(() => {
    return regions
      ?.map((r) => {
        return r.countries?.map((c) => ({
          country: c.iso_2 ?? "",
          region: r.id,
          label: c.display_name ?? "",
        }))
      })
      .flat()
      .filter((o): o is CountryOption => !!o)
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [regions])

  useEffect(() => {
    if (countryCode) {
      const option = options?.find((o) => o?.country === countryCode)
      setCurrent(option)
    } else if (options?.length) {
      setCurrent(options[0])
    }
  }, [options, countryCode])

  const handleChange = (option: CountryOption) => {
    updateRegion(option.country, currentPath)
    close()
  }

  return (
    <div className="w-full relative">
      <Listbox
        as="div"
        onChange={handleChange}
        value={current ?? options?.[0]}
      >
        <ListboxButton className="py-1 w-full text-left">
          <div className="txt-compact-small flex items-center gap-x-2 flex-wrap">
            <span className="text-zinc-400">Envio para:</span>
            {current && (
              <span className="txt-compact-small flex items-center gap-x-2 text-zinc-100 font-medium">
                <ReactCountryFlag
                  svg
                  style={{
                    width: "16px",
                    height: "16px",
                  }}
                  countryCode={current.country ?? ""}
                />
                {current.label}
              </span>
            )}
          </div>
        </ListboxButton>
        <div className="relative w-full">
          <Transition
            show={state}
            as={Fragment}
            leave="transition ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <ListboxOptions
              data-lenis-prevent
              className="absolute bottom-full mb-2 left-0 max-h-[260px] overflow-y-auto z-[250] bg-white drop-shadow-xl text-xs uppercase text-zinc-900 no-scrollbar rounded-lg w-full border border-zinc-200"
              static
            >
              {options?.map((o, index) => {
                return (
                  <ListboxOption
                    key={index}
                    value={o}
                    className="py-2.5 hover:bg-zinc-100 px-3 cursor-pointer flex items-center gap-x-2"
                  >
                    <ReactCountryFlag
                      svg
                      style={{
                        width: "16px",
                        height: "16px",
                      }}
                      countryCode={o?.country ?? ""}
                    />
                    <span>{o?.label}</span>
                  </ListboxOption>
                )
              })}
            </ListboxOptions>
          </Transition>
        </div>
      </Listbox>
    </div>
  )
}

export default CountrySelect
