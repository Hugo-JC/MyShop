export type LandingMediaAsset = {
  id: string
  src: string
  alt: string
  recommendedAspect: "16:9" | "4:3" | "1:1"
  replaceHint: string
}

/**
 * Mapa centralizado de imagens da Landing Page.
 * Todas as imagens geradas ficam em `apps/storefront/public/images/landing/`
 * com nomes diretos para facilitar a substituicao futura.
 */
export const LANDING_MEDIA_ASSETS: Record<
  | "heroStudio"
  | "angolaCheckout"
  | "fashionShowcase"
  | "migrationLogistics"
  | "founderPortrait"
  | "medusaTeeBlack"
  | "medusaSweatshirt"
  | "medusaSweatpants",
  LandingMediaAsset
> = {
  heroStudio: {
    id: "hero-estudio-luanda",
    src: "/images/landing/01-hero-estudio-luanda.jpg",
    alt: "Estúdio digital de comércio em Luanda com smartphone exibindo vitrine MyShop e caixas minimalistas",
    recommendedAspect: "16:9",
    replaceHint: "public/images/landing/01-hero-estudio-luanda.jpg",
  },
  angolaCheckout: {
    id: "checkout-multicaixa-luanda",
    src: "/images/landing/02-checkout-multicaixa-luanda.jpg",
    alt: "Balcão de loja moderna em Luanda com pagamento móvel e sacolas de entrega",
    recommendedAspect: "4:3",
    replaceHint: "public/images/landing/02-checkout-multicaixa-luanda.jpg",
  },
  fashionShowcase: {
    id: "vitrine-loja-moda",
    src: "/images/landing/03-vitrine-loja-moda.jpg",
    alt: "Curadoria de vestuário minimalista em cabide de aço escovado para loja online",
    recommendedAspect: "4:3",
    replaceHint: "public/images/landing/03-vitrine-loja-moda.jpg",
  },
  migrationLogistics: {
    id: "migracao-estoque-envios",
    src: "/images/landing/04-migracao-estoque-envios.jpg",
    alt: "Estação de preparação de encomendas e tablet com controlo de inventário em tempo real",
    recommendedAspect: "4:3",
    replaceHint: "public/images/landing/04-migracao-estoque-envios.jpg",
  },
  founderPortrait: {
    id: "depoimento-fundadora-angola",
    src: "/images/landing/05-depoimento-fundadora-angola.jpg",
    alt: "Retrato de fundadora de marca de moda angolana no seu atelier em Luanda",
    recommendedAspect: "1:1",
    replaceHint: "public/images/landing/05-depoimento-fundadora-angola.jpg",
  },
  medusaTeeBlack: {
    id: "produto-demo-camiseta",
    src: "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-black-front.png",
    alt: "Camiseta essencial preta do catalogo base Medusa",
    recommendedAspect: "1:1",
    replaceHint: "Imagem de catalogo Medusa",
  },
  medusaSweatshirt: {
    id: "produto-demo-sweatshirt",
    src: "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-front.png",
    alt: "Sweatshirt cinza vintage do catalogo base Medusa",
    recommendedAspect: "1:1",
    replaceHint: "Imagem de catalogo Medusa",
  },
  medusaSweatpants: {
    id: "produto-demo-calca",
    src: "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatpants-gray-front.png",
    alt: "Calca de algodao cinza do catalogo base Medusa",
    recommendedAspect: "1:1",
    replaceHint: "Imagem de catalogo Medusa",
  },
}
