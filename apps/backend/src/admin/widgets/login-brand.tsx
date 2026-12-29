import { defineWidgetConfig } from "@medusajs/admin-sdk"

/**
 * IMPORTANTE — NAO VOLTAR A ADICIONAR CONTEUDO AQUI!
 *
 * A tela de login (/app/login) foi definida pelo utilizador para ser APENAS
 * simples, calma e limpa (fundo escuro #040b13, apenas o icone do logo no topo
 * esquerdo via LoginChrome, e o cartao branco do formulario de login).
 *
 * Nao adicionar retangulo azul, texto "MyShop", "MyShop Admin", slogans,
 * badges ou qualquer outro elemento extra dentro da zona `login.before`.
 */
const LoginBrandWidget = () => {
  return null
}

export const config = defineWidgetConfig({
  zone: "login.before",
})

export default LoginBrandWidget
