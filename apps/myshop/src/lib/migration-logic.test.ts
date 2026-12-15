import test from "node:test"
import assert from "node:assert/strict"
import {
  formatKwanza,
  validateAngolaPhone,
  validateOnboardingForm,
} from "./routing"
import {
  calculateMigrationImpact,
  HOW_IT_WORKS_STEPS,
  LANDING_FAQ_ITEMS,
} from "./migration-logic"

test("validateAngolaPhone validates 9-digit local numbers and +244 international format", () => {
  assert.equal(validateAngolaPhone("+244 923 456 789"), true)
  assert.equal(validateAngolaPhone("923456789"), true)
  assert.equal(validateAngolaPhone("222345678"), false)
  assert.equal(validateAngolaPhone("12345"), false)
})

test("formatKwanza formats integer AOA currency values cleanly", () => {
  const formatted = formatKwanza(35000)
  assert.ok(formatted.endsWith(" Kz"))
  assert.ok(formatted.includes("35"))
})

test("validateOnboardingForm validates store name, Angola phone, and email", () => {
  assert.equal(
    validateOnboardingForm({
      storeName: "Kizomba Atelier",
      whatsapp: "+244 923 456 789",
      email: "contato@kizomba.ao",
    }).valid,
    true
  )
  assert.equal(
    validateOnboardingForm({
      storeName: "A",
      whatsapp: "+244 923 456 789",
      email: "contato@kizomba.ao",
    }).valid,
    false
  )
  assert.equal(
    validateOnboardingForm({
      storeName: "Kizomba Atelier",
      whatsapp: "123",
      email: "contato@kizomba.ao",
    }).valid,
    false
  )
  assert.equal(
    validateOnboardingForm({
      storeName: "Kizomba Atelier",
      whatsapp: "923456789",
      email: "email-invalido",
    }).valid,
    false
  )
})

test("calculateMigrationImpact computes deterministic GMV, saved hours, and recovery", () => {
  const result = calculateMigrationImpact({
    monthlyOrders: 100,
    averageTicketAOA: 25000,
    currentChannel: "whatsapp",
  })

  assert.equal(result.monthlyGMV, 2500000)
  assert.equal(result.hoursSavedPerMonth, 23)
  assert.equal(result.recoveredRevenueAOA, 600000)
  assert.equal(result.estimatedLaunchHours, 24)
})

test("HOW_IT_WORKS_STEPS and LANDING_FAQ_ITEMS contain complete merchant content", () => {
  assert.equal(HOW_IT_WORKS_STEPS.length, 3)
  assert.ok(LANDING_FAQ_ITEMS.length >= 6)
  assert.ok(LANDING_FAQ_ITEMS.every((item) => item.question && item.answer))
})
