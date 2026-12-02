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
