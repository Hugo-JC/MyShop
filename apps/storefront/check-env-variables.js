const c = require("ansi-colors");

const requiredEnvs = [
  {
    key: "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY",
    description:
      "Learn how to create a publishable key: https://docs.medusajs.com/v2/resources/storefront-development/publishable-api-keys",
  },
];

const requiredProductionSecrets = ["REVALIDATE_SECRET", "MYSHOP_SSR_SECRET"];

const PLACEHOLDER_SECRET_MARKERS = [
  "change-me",
  "changeme",
  "dev-secret",
  "placeholder",
];
const MIN_PRODUCTION_SECRET_LENGTH = 16;

function isUsableProductionSecret(value) {
  const normalized = (value || "").trim().toLowerCase();
  return (
    normalized.length >= MIN_PRODUCTION_SECRET_LENGTH &&
    !PLACEHOLDER_SECRET_MARKERS.some((marker) => normalized.includes(marker))
  );
}

function checkEnvVariables() {
  const isProduction = process.env.NODE_ENV === "production";

  const missingEnvs = requiredEnvs.filter(function (env) {
    return !process.env[env.key];
  });

  if (missingEnvs.length > 0) {
    if (isProduction) {
      throw new Error(
        `[MyShop storefront] Missing required environment variables in production: ${missingEnvs
          .map((env) => env.key)
          .join(", ")}`
      );
    }
    console.warn(
      c.yellow.bold(
        "\n[MyShop storefront] Running in in-memory mock mode (no NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY set)\n"
      )
    );
  }

  const unusableSecrets = requiredProductionSecrets.filter(
    (name) => !isUsableProductionSecret(process.env[name])
  );

  if (unusableSecrets.length > 0) {
    if (isProduction) {
      throw new Error(
        `[MyShop storefront] Missing or placeholder secrets in production: ${unusableSecrets.join(
          ", "
        )}. Generate values with \`openssl rand -base64 32\` before deploying.`
      );
    }
    console.warn(
      c.yellow.bold(
        `\n[MyShop storefront] Using development-default secrets for: ${unusableSecrets.join(
          ", "
        )}. Set them to random values before deploying.\n`
      )
    );
  }
}

module.exports = checkEnvVariables;
