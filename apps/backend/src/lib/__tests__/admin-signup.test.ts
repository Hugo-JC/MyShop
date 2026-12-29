import test from "node:test"
import assert from "node:assert/strict"
import {
  evaluatePasswordRules,
  normalizePersonName,
  normalizeSignupEmail,
  validateAdminSignupInput,
} from "../admin-signup"

test("normalizeSignupEmail trims and lowercases email addresses", () => {
  assert.equal(normalizeSignupEmail("  Ana.Silva@MyShop.AO  "), "ana.silva@myshop.ao")
})

test("normalizePersonName trims outer spaces and collapses repeated whitespace", () => {
  assert.equal(normalizePersonName("  Ana   Maria   Silva  "), "Ana Maria Silva")
})

test("evaluatePasswordRules tracks length, letter, number, and confirmation match", () => {
  const empty = evaluatePasswordRules("", "")
  assert.deepEqual(
    empty.map((r) => [r.id, r.passed]),
    [
      ["length", false],
      ["letter", false],
      ["number", false],
      ["match", false],
    ]
  )

  const lettersOnly = evaluatePasswordRules("abcdefgh", "abcdefgh")
  assert.equal(lettersOnly.find((r) => r.id === "length")?.passed, true)
  assert.equal(lettersOnly.find((r) => r.id === "letter")?.passed, true)
  assert.equal(lettersOnly.find((r) => r.id === "number")?.passed, false)
  assert.equal(lettersOnly.find((r) => r.id === "match")?.passed, true)

  const mismatch = evaluatePasswordRules("Segura123", "Segura124")
  assert.equal(mismatch.find((r) => r.id === "length")?.passed, true)
  assert.equal(mismatch.find((r) => r.id === "letter")?.passed, true)
  assert.equal(mismatch.find((r) => r.id === "number")?.passed, true)
  assert.equal(mismatch.find((r) => r.id === "match")?.passed, false)

  const valid = evaluatePasswordRules("Segura123", "Segura123")
  assert.equal(valid.every((r) => r.passed), true)
})

test("validateAdminSignupInput accepts valid input and normalizes fields", () => {
  const result = validateAdminSignupInput({
    first_name: "  Ana  Maria ",
    last_name: " Silva ",
    email: "  ANA@MyShop.AO ",
    password: "Password123",
    confirm_password: "Password123",
  })

  assert.equal(result.ok, true)
  if (result.ok) {
    assert.deepEqual(result.normalized, {
      first_name: "Ana Maria",
      last_name: "Silva",
      email: "ana@myshop.ao",
      password: "Password123",
    })
  }
})

test("validateAdminSignupInput rejects invalid names, emails, weak passwords, and mismatches", () => {
  const badNames = validateAdminSignupInput({
    first_name: "A",
    last_name: "",
    email: "invalido",
    password: "curta",
    confirm_password: "outra",
  })
  assert.equal(badNames.ok, false)
  if (!badNames.ok) {
    assert.ok(badNames.fieldErrors.first_name)
    assert.ok(badNames.fieldErrors.last_name)
    assert.ok(badNames.fieldErrors.email)
    assert.ok(badNames.fieldErrors.password)
    assert.ok(badNames.fieldErrors.confirm_password)
  }

  const weakPassword = validateAdminSignupInput({
    first_name: "Carlos",
    last_name: "Mendes",
    email: "carlos@myshop.ao",
    password: "OnlyLettersPassword",
    confirm_password: "OnlyLettersPassword",
  })
  assert.equal(weakPassword.ok, false)
  if (!weakPassword.ok) {
    assert.equal(
      weakPassword.fieldErrors.password,
      "A palavra-passe deve incluir letras e números."
    )
    assert.equal(weakPassword.fieldErrors.confirm_password, undefined)
  }

  const tooLongPassword = validateAdminSignupInput({
    first_name: "Carlos",
    last_name: "Mendes",
    email: "carlos@myshop.ao",
    password: `A1${"x".repeat(127)}`,
    confirm_password: `A1${"x".repeat(127)}`,
  })
  assert.equal(tooLongPassword.ok, false)
  if (!tooLongPassword.ok) {
    assert.ok(tooLongPassword.fieldErrors.password)
  }
})
