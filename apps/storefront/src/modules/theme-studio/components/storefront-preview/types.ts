export type PreviewSection =
  | "announcement"
  | "header"
  | "hero"
  | "catalog"
  | "editorial"
  | "footer"

export type PreviewViewport = "desktop" | "mobile"

export const SECTION_LABELS: Record<PreviewSection, string> = {
  announcement: "Barra de anúncios",
  header: "Cabeçalho",
  hero: "Hero",
  catalog: "Coleção em destaque",
  editorial: "História da marca",
  footer: "Rodapé",
}
