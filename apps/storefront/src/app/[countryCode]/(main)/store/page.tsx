import { redirect } from "next/navigation"
import { resolveTenantTheme } from "@lib/data/themes"

export default async function LegacyStoreRedirectPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const tenantTheme = await resolveTenantTheme()
  redirect(`/${tenantTheme.store.slug}/${countryCode}/mystore`)
}
