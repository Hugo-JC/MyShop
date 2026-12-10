import firebaseRulesPlugin from "@firebase/eslint-plugin-security-rules"

export default [
  {
    ignores: ["dist/**/*", "node_modules/**/*", "apps/**/*"],
  },
  firebaseRulesPlugin.configs["flat/recommended"],
]
