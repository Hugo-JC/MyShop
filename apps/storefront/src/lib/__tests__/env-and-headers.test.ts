import assert from "node:assert/strict"
import test from "node:test"
import {
  getRequiredSecret,
  isUsableProductionSecret,
  MissingSecretError,
} from "../env"
import { stripInternalHeaders } from "../request-headers"

const ENV_KEYS = ["NODE_ENV", "REVALIDATE_SECRET", "MYSHOP_SSR_SECRET"] as const

function withEnv(
  overrides: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>,
  run: () => void
) {
  const env = process.env as Record<string, string | undefined>
  const previous = Object.fromEntries(ENV_KEYS.map((key) => [key, env[key]]))
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete env[key]
    } else {
      env[key] = value
    }
  }
  try {
    run()
  } finally {
    for (const key of ENV_KEYS) {
      const value = previous[key]
      if (value === undefined) {
        delete env[key]
      } else {
        env[key] = value
      }
    }
  }
}

test("getRequiredSecret throws in production when the secret is missing", () => {
  withEnv({ NODE_ENV: "production", REVALIDATE_SECRET: undefined }, () => {
    assert.throws(
      () => getRequiredSecret("REVALIDATE_SECRET"),
      MissingSecretError
    )
  })
})

test("getRequiredSecret throws in production for placeholder and short secrets", () => {
  assert.equal(
    isUsableProductionSecret("mystore-dev-revalidate-secret-change-me"),
    false
  )
  assert.equal(isUsableProductionSecret("short"), false)
  assert.equal(isUsableProductionSecret("k3J9xQ2mP7vR8sT1wY4z"), true)

  withEnv(
    {
      NODE_ENV: "production",
      MYSHOP_SSR_SECRET: "mystore-dev-ssr-secret-change-me",
    },
    () => {
      assert.throws(
        () => getRequiredSecret("MYSHOP_SSR_SECRET"),
        MissingSecretError
      )
    }
  )
})

test("getRequiredSecret accepts a strong secret in production", () => {
  withEnv(
    { NODE_ENV: "production", REVALIDATE_SECRET: "k3J9xQ2mP7vR8sT1wY4z" },
    () => {
      assert.equal(getRequiredSecret("REVALIDATE_SECRET"), "k3J9xQ2mP7vR8sT1wY4z")
    }
  )
})

test("getRequiredSecret falls back to development defaults outside production", () => {
  withEnv({ NODE_ENV: "development", REVALIDATE_SECRET: undefined }, () => {
    assert.equal(
      getRequiredSecret("REVALIDATE_SECRET"),
      "mystore-dev-revalidate-secret-change-me"
    )
  })
  withEnv(
    { NODE_ENV: "development", MYSHOP_SSR_SECRET: "custom-dev-secret" },
    () => {
      assert.equal(getRequiredSecret("MYSHOP_SSR_SECRET"), "custom-dev-secret")
    }
  )
})

test("stripInternalHeaders removes client-supplied x-mystore-* and x-myshop-* headers", () => {
  const incoming = new Headers({
    "x-mystore-tenant": "forged-store",
    "X-Mystore-Preview": "draft",
    "x-mystore-preview-token": "forged-token",
    "x-mystore-ssr-auth": "forged-secret",
    "X-Myshop-Role": "admin",
    "x-forwarded-for": "203.0.113.10",
    authorization: "Bearer abc",
  })

  const cleaned = stripInternalHeaders(incoming)

  assert.equal(cleaned.get("x-mystore-tenant"), null)
  assert.equal(cleaned.get("x-mystore-preview"), null)
  assert.equal(cleaned.get("x-mystore-preview-token"), null)
  assert.equal(cleaned.get("x-mystore-ssr-auth"), null)
  assert.equal(cleaned.get("x-myshop-role"), null)
  assert.equal(cleaned.get("x-forwarded-for"), "203.0.113.10")
  assert.equal(cleaned.get("authorization"), "Bearer abc")
})
