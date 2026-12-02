import { expect, test } from "@playwright/test"

// Playwright's Chromium doesn't ship Chrome's on-device models, so this covers the page and its
// fallback. The translation itself was checked by hand in Chrome.
test("explains what's needed where the on-device APIs are missing", async ({ page }) => {
  await page.addInitScript(() => {
    delete (globalThis as Record<string, unknown>).Translator
    delete (globalThis as Record<string, unknown>).LanguageDetector
  })
  await page.goto("/translate")
  await expect(page.getByText("needs Chrome 138 or later")).toBeVisible()
  await expect(page.getByRole("textbox", { name: "Text to translate" })).toBeVisible()
  await expect(page.getByText("0 network requests")).toBeVisible()
})

test("the comparison page loads with its masked names, and steps wait their turn", async ({ page }) => {
  await page.goto("/translate/compare")
  await expect(page.getByRole("region", { name: "Original text" })).toContainText("星野精密")
  await page.getByRole("button", { name: "Masked names · 5" }).click()
  await expect(page.getByRole("list", { name: "Masked names" }).getByRole("listitem")).toHaveCount(5)
  await page.getByRole("textbox", { name: "Add a masked name" }).fill("Acme Robotics")
  await page.keyboard.press("Enter")
  await expect(page.getByRole("list", { name: "Masked names" })).toContainText("Acme Robotics")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: "Translate segments" })).toBeDisabled()
})
