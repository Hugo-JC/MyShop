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

test("calculateMigrationImpact computes deterministic GMV, saved hours, annual gain, and WhatsApp toggle delta", () => {
  const withWhatsApp = calculateMigrationImpact({
    monthlyOrders: 100,
    averageTicketAOA: 25000,
    currentChannel: "whatsapp",
    whatsappCheckoutEnabled: true,
  })

  const withoutWhatsApp = calculateMigrationImpact({
    monthlyOrders: 100,
    averageTicketAOA: 25000,
    currentChannel: "whatsapp",
    whatsappCheckoutEnabled: false,
  })

  assert.equal(withWhatsApp.monthlyGMV, 2500000)
  assert.equal(withWhatsApp.hoursSavedPerMonth, 23)
  assert.equal(withWhatsApp.recoveredRevenueAOA, 600000)
  assert.equal(withWhatsApp.annualRecoveredRevenueAOA, 7200000)
  assert.equal(withWhatsApp.checkoutSpeedMultiplier, "4.5x mais rápido")
  assert.equal(withWhatsApp.estimatedLaunchHours, 24)

  assert.ok(withoutWhatsApp.hoursSavedPerMonth < withWhatsApp.hoursSavedPerMonth)
  assert.ok(
    withoutWhatsApp.recoveredRevenueAOA < withWhatsApp.recoveredRevenueAOA
  )
  assert.equal(withoutWhatsApp.checkoutSpeedMultiplier, "2.0x mais rápido")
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

test("HOW_IT_WORKS_STEPS, FAQ_CATEGORIES, and LANDING_FAQ_ITEMS cover WhatsApp checkout and core flows", () => {
  assert.equal(HOW_IT_WORKS_STEPS.length, 3)
  assert.ok(
    HOW_IT_WORKS_STEPS.some((step) =>
      step.description.toLowerCase().includes("whatsapp")
    )
  )
  assert.ok(FAQ_CATEGORIES.length >= 4)
  assert.ok(LANDING_FAQ_ITEMS.length >= 8)

  const whatsappFaq = LANDING_FAQ_ITEMS.find((item) => item.id === "faq-whatsapp-checkout")
  assert.ok(whatsappFaq, "Expected dedicated WhatsApp checkout FAQ item")
  assert.ok(whatsappFaq.answer.toLowerCase().includes("admin"))
  assert.ok(whatsappFaq.answer.toLowerCase().includes("whatsapp"))
  assert.ok(LANDING_FAQ_ITEMS.every((item) => item.question && item.answer))
})
