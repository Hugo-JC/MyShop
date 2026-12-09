const c = require("ansi-colors");

const requiredEnvs = [
  {
    key: "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY",
    // TODO: we need a good doc to point this to
    description:
      "Learn how to create a publishable key: https://docs.medusajs.com/v2/resources/storefront-development/publishable-api-keys",
  },
];

function checkEnvVariables() {
  const missingEnvs = requiredEnvs.filter(function (env) {
    c;
    return !process.env[env.key];
  });

  if (missingEnvs.length > 0) {
    console.warn(
      c.yellow.bold("\n[AI Studio] Running in in-memory mock Medusa storefront mode (no NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY set)\n")
    );
  }
}

module.exports = checkEnvVariables;
