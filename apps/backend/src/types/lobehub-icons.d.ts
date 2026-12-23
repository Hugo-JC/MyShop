// O pacote @lobehub/icons não expõe "types" nos subcaminhos do campo "exports",
// por isso declaramos aqui os ícones usados no painel Apps/MCP do Admin.
declare module "@lobehub/icons/es/*/Mono" {
  import type { ForwardRefExoticComponent, SVGProps } from "react"

  type LobeIconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
    size?: number | string
  }

  const Icon: ForwardRefExoticComponent<LobeIconProps>
  export default Icon
}

declare module "@lobehub/icons/es/*/Color" {
  import type { ForwardRefExoticComponent, SVGProps } from "react"

  type LobeIconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
    size?: number | string
  }

  const Icon: ForwardRefExoticComponent<LobeIconProps>
  export default Icon
}
