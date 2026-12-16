import test from "node:test"
import assert from "node:assert/strict"
import {
  formatKwanza,
  validateAngolaPhone,
  validateOnboardingForm,
} from "./routing"
import {
  calculateMigrationImpact,
  FAQ_CATEGORIES,
  HOW_IT_WORKS_STEPS,
  LANDING_FAQ_ITEMS,
  MYSHOP_PLANS,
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

test("calculateMigrationImpact computes deterministic GMV, saved hours, annual gain, and AppyPay toggle delta", () => {
  const withAppyPay = calculateMigrationImpact({
    monthlyOrders: 100,
    averageTicketAOA: 25000,
    currentChannel: "whatsapp",
    appypayEnabled: true,
  })

  const withoutAppyPay = calculateMigrationImpact({
    monthlyOrders: 100,
    averageTicketAOA: 25000,
    currentChannel: "whatsapp",
    appypayEnabled: false,
  })

  assert.equal(withAppyPay.monthlyGMV, 2500000)
  assert.equal(withAppyPay.hoursSavedPerMonth, 23)
  assert.equal(withAppyPay.recoveredRevenueAOA, 600000)
  assert.equal(withAppyPay.annualRecoveredRevenueAOA, 7200000)
  assert.equal(withAppyPay.checkoutSpeedMultiplier, "4.5x mais rápido")
  assert.equal(withAppyPay.estimatedLaunchHours, 24)

  assert.ok(withoutAppyPay.hoursSavedPerMonth < withAppyPay.hoursSavedPerMonth)
  assert.ok(
    withoutAppyPay.recoveredRevenueAOA < withAppyPay.recoveredRevenueAOA
  )
  assert.equal(withoutAppyPay.checkoutSpeedMultiplier, "2.0x mais rápido")
})

test("MYSHOP_PLANS defines complete editable Kwanza tiers and privileges", () => {
  assert.equal(MYSHOP_PLANS.length, 3)
  assert.deepEqual(
    MYSHOP_PLANS.map((p) => p.id),
    ["essencial", "crescimento", "escala"]
  )
  assert.ok(
    MYSHOP_PLANS.every(
      (plan) =>
        plan.name &&
        plan.tagline &&
        plan.monthlyPriceAOA !== null &&
        plan.annualMonthlyPriceAOA !== null &&
        plan.annualMonthlyPriceAOA < plan.monthlyPriceAOA &&
        plan.features.length >= 4
    )
  )
})

test("HOW_IT_WORKS_STEPS, FAQ_CATEGORIES, and LANDING_FAQ_ITEMS cover AppyPay and core flows", () => {
  assert.equal(HOW_IT_WORKS_STEPS.length, 3)
  assert.ok(
    HOW_IT_WORKS_STEPS.some((step) =>
      step.description.toLowerCase().includes("appypay")
    )
  )
  assert.ok(FAQ_CATEGORIES.length >= 4)
  assert.ok(LANDING_FAQ_ITEMS.length >= 8)

  const appypayFaq = LANDING_FAQ_ITEMS.find((item) => item.id === "faq-appypay")
  assert.ok(appypayFaq, "Expected dedicated AppyPay FAQ item")
  assert.ok(appypayFaq.answer.toLowerCase().includes("conta"))
  assert.ok(appypayFaq.answer.toLowerCase().includes("app"))
  assert.ok(LANDING_FAQ_ITEMS.every((item) => item.question && item.answer))
})
