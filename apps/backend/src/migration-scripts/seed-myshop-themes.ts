import { MedusaContainer } from "@medusajs/framework"
import { seedThemes } from "../modules/myshop/seed-themes"

export default async function seedMyshopThemes({
  container,
}: {
  container: MedusaContainer
}) {
  await seedThemes(container)
}
