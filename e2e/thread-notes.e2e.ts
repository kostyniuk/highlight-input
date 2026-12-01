import { expect, test, type Page } from "@playwright/test"
import { dragSelectionToNotes, inThreadView, pointOnSelection, scrollToMessage, selectText, textEdge, threadScrollTop } from "./helpers"

const notes = (page: Page) => page.getByRole("list", { name: "Notes" }).getByRole("listitem")
const currentTurn = (page: Page) => page.locator(".strip[aria-current]").getAttribute("data-turn")

test.beforeEach(async ({ page }) => {
  await page.goto("/notes")
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByRole("heading", { name: "Ship the stock-chat demo" })).toBeVisible()
})

const toTop = (page: Page) => page.evaluate(() => document.querySelector(".thread")!.scrollTo(0, 0))

test("the thread opens at the latest message", async ({ page }) => {
  await expect
    .poll(() => page.evaluate(() => { const t = document.querySelector(".thread")!; return t.scrollHeight - t.scrollTop - t.clientHeight }))
    .toBeLessThan(2)
  await expect(page.getByRole("button", { name: "Next turn" })).toHaveAttribute("aria-disabled", "true")
})

test("the thread is already at the latest message when the HTML finishes parsing", async ({ page }) => {
  await page.addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const t = document.querySelector(".thread")!
      ;(window as unknown as { gap: number }).gap = t.scrollHeight - t.scrollTop - t.clientHeight
    })
  )
  await page.goto("/notes")
  expect(await page.evaluate(() => (window as unknown as { gap: number }).gap)).toBeLessThan(2)
})

test("loading the page doesn't shift the layout", async ({ page }) => {
  await page.evaluate(() => {
    const t = document.querySelector(".thread")!
    localStorage.setItem("thread-notes:notes", JSON.stringify([{ id: "a", msgId: "m40", parts: [{ msgId: "m40", block: 0, start: 0, end: 40 }], text: "The free credits ran out.", color: 0 }]))
    return t
  })
  await page.reload()
  await page.waitForTimeout(800)
  const cls = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let total = 0
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) total += e.value
        }).observe({ type: "layout-shift", buffered: true })
        setTimeout(() => resolve(total), 200)
      })
  )
  expect(cls).toBeLessThan(0.01)
})

test.describe("turn rail", () => {
  test("next and previous step one turn at a time", async ({ page }) => {
    await toTop(page)
    await page.locator(".rail").hover()
    const next = page.getByRole("button", { name: "Next turn" })
    const previous = page.getByRole("button", { name: "Previous turn" })
    for (const expected of ["1", "2", "3"]) {
      await next.click()
      await expect.poll(() => currentTurn(page)).toBe(expected)
    }
    await previous.click()
    await expect.poll(() => currentTurn(page)).toBe("2")
  })

  test("previous is unavailable on the first turn and next on the last", async ({ page }) => {
    await toTop(page)
    await page.locator(".rail").hover()
    await expect(page.getByRole("button", { name: "Previous turn" })).toHaveAttribute("aria-disabled", "true")
    await page.evaluate(() => document.querySelector(".thread")!.scrollTo(0, 1e6))
    await expect(page.getByRole("button", { name: "Next turn" })).toHaveAttribute("aria-disabled", "true")
  })

  test("hovering a turn previews it, clicking jumps there", async ({ page }) => {
    const turn = page.getByRole("button", { name: /^Turn 12:/ })
    await turn.hover()
    await expect(page.locator(".rail-preview")).toContainText("Can the pill colours follow dark mode?")
    await turn.click()
    await expect.poll(() => currentTurn(page)).toBe("11")
    expect(await inThreadView(page, "#m23")).toBe(true)
  })

  test("pressing and sliding along the rail jumps where you let go", async ({ page }) => {
    const first = (await page.getByRole("button", { name: /^Turn 1:/ }).boundingBox())!
    const target = (await page.getByRole("button", { name: /^Turn 9:/ }).boundingBox())!
    await page.mouse.move(first.x + 8, first.y + first.height / 2)
    await page.mouse.down()
    await page.mouse.move(target.x + 8, target.y + target.height / 2, { steps: 12 })
    await expect(page.locator(".rail-preview")).toBeVisible()
    await page.mouse.up()
    await expect.poll(() => currentTurn(page)).toBe("8")
  })

  test("arrow keys preview and Enter jumps", async ({ page }) => {
    await page.getByRole("button", { name: /^Turn 1:/ }).focus()
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("ArrowDown")
    await expect(page.locator(".rail-preview")).toContainText("Ok, how do I get an Exa key?")
    await page.keyboard.press("Enter")
    await expect.poll(() => currentTurn(page)).toBe("2")
  })

  test("the rail marks turns that hold notes", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await expect(page.locator('.strip[data-turn="0"][data-noted]')).toHaveCount(1)
  })
})

test.describe("notes", () => {
  test("a selection becomes a note with N, highlighted in the thread", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await expect(notes(page)).toHaveCount(1)
    await expect(notes(page).first()).toContainText("Start from the repo you already have.")
    await expect(notes(page).first()).toContainText("Turn 1")
    await expect(page.locator("#m2 mark.kept").first()).toBeVisible()
    await expect(page.getByRole("button", { name: "Save note" })).toBeHidden()
  })

  test("Save note in the popover saves the selection", async ({ page }) => {
    await selectText(page, "#m4 .msg-body p")
    await page.getByRole("button", { name: "Save note" }).click()
    await expect(notes(page)).toHaveCount(1)
    await expect(notes(page).first()).toContainText("That's expected.")
  })

  test("a selection across paragraphs, code and messages is one note", async ({ page }) => {
    await selectText(page, "#m4 .msg-body p", "#m6 .msg-body p")
    await page.keyboard.press("n")
    await expect(notes(page)).toHaveCount(1)
    const text = await notes(page).first().locator(".card-text").textContent()
    expect(text).toContain("That's expected.")
    expect(text).toContain("The cleanest way")
    await expect(page.locator("#m5 mark.kept")).not.toHaveCount(0)
  })

  test("a note's text leaves out code block headers", async ({ page }) => {
    await selectText(page, "#m6 .msg-body p", "#m6 .msg-body p:nth-of-type(2)")
    await page.keyboard.press("n")
    const text = await notes(page).first().locator(".card-text").textContent()
    expect(text).toContain("vercel env pull")
    expect(text).not.toContain("Terminal")
    expect(text).not.toContain("Copy")
  })

  test("dragging a selection into the panel saves it", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p", "#m2 .msg-body p:last-of-type")
    await dragSelectionToNotes(page)
    await expect(notes(page)).toHaveCount(1)
    await expect(page.locator("#m2 mark.kept").first()).toBeVisible()
  })

  test("the cursor offers to grab the selection", async ({ page }) => {
    await selectText(page, "#m4 .msg-body p")
    const at = await pointOnSelection(page)
    await page.mouse.move(at.x, at.y)
    await expect(page.locator(".thread")).toHaveCSS("cursor", "grab")
    await page.mouse.down()
    await page.mouse.move(at.x + 40, at.y + 30, { steps: 6 })
    await expect(page.locator("html")).toHaveAttribute("data-dragging", "")
    await expect(page.locator("#m4 .msg-body p").first()).toHaveCSS("user-select", "text")
    await page.keyboard.press("Escape")
    await page.mouse.up()
    await expect(page.locator("html")).not.toHaveAttribute("data-dragging", "")
  })

  test("a triple click still selects the whole paragraph", async ({ page }) => {
    await scrollToMessage(page, "m4")
    const at = await textEdge(page, "#m4 .msg-body p", "start")
    await page.mouse.click(at.x + 30, at.y, { clickCount: 3 })
    const text = await page.evaluate(() => getSelection()!.toString().trim())
    expect(text.length).toBeGreaterThan(100)
  })

  test("the grab cursor goes away once the selection is saved", async ({ page }) => {
    await selectText(page, "#m4 .msg-body p")
    const at = await pointOnSelection(page)
    await page.mouse.move(at.x, at.y)
    await expect(page.locator(".thread")).toHaveCSS("cursor", "grab")
    await page.keyboard.press("n")
    await expect(notes(page)).toHaveCount(1)
    await expect(page.locator(".thread")).not.toHaveCSS("cursor", "grab")
  })

  test("a long selection stays inside the dragged card", async ({ page }) => {
    await selectText(page, "#m6 .msg-body p", "#m6 .msg-body p:nth-of-type(2)")
    const from = await pointOnSelection(page)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 120, from.y + 40, { steps: 8 })
    const fits = await page.evaluate(() => {
      const card = document.querySelector("[data-drag-preview]")!
      const text = card.querySelector(".drag-source-text")
      if (!text) return false
      const box = card.getBoundingClientRect()
      const r = text.getBoundingClientRect()
      return r.bottom <= box.bottom + 1 && r.right <= box.right + 1 && getComputedStyle(text).overflow === "hidden"
    })
    await page.keyboard.press("Escape")
    await page.mouse.up()
    expect(fits).toBe(true)
  })

  test("dropping a selection elsewhere doesn't save it", async ({ page }) => {
    await selectText(page, "#m4 .msg-body p")
    const box = (await page.locator("#m4").boundingBox())!
    await page.mouse.move(box.x + 60, box.y + 20)
    await page.mouse.down()
    await page.mouse.move(box.x + 200, box.y + 200, { steps: 10 })
    await page.mouse.up()
    await expect(notes(page)).toHaveCount(0)
  })

  test("Escape during a drag cancels it and keeps the selection", async ({ page }) => {
    await selectText(page, "#m4 .msg-body p")
    const box = (await page.locator("#m4 .msg-body").boundingBox())!
    const panel = (await page.getByRole("complementary", { name: "Notes" }).boundingBox())!
    await page.mouse.move(box.x + 40, box.y + 10)
    await page.mouse.down()
    await page.mouse.move(panel.x + 100, panel.y + 150, { steps: 12 })
    await page.keyboard.press("Escape")
    await page.mouse.up()
    await expect(notes(page)).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Save note" })).toBeVisible()
  })

  test("overlapping notes keep both highlights", async ({ page }) => {
    await selectText(page, "#m4 .msg-body p")
    await page.keyboard.press("n")
    await selectText(page, "#m4 .msg-body p", "#m6 .msg-body p")
    await page.keyboard.press("n")
    await expect(notes(page)).toHaveCount(2)
    const ids = await page.locator("#m4 mark.kept").first().getAttribute("data-kept")
    expect(ids?.split(" ")).toHaveLength(2)
  })

  test("each note gets its own colour", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await selectText(page, "#m4 .msg-body p")
    await page.keyboard.press("n")
    const colors = await notes(page).evaluateAll((els) => els.map((el) => el.getAttribute("data-color")))
    expect(new Set(colors).size).toBe(2)
  })

  test("clicking a note scrolls back to it", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await page.evaluate(() => document.querySelector(".thread")!.scrollTo(0, 1e6))
    await expect.poll(() => inThreadView(page, "#m2 mark.kept")).toBe(false)
    await notes(page).first().click()
    await expect.poll(() => inThreadView(page, "#m2 mark.kept")).toBe(true)
  })

  test("J and K step through notes in thread order", async ({ page }) => {
    await scrollToMessage(page, "m30")
    await selectText(page, "#m30 .msg-body p")
    await page.keyboard.press("n")
    await scrollToMessage(page, "m2")
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await page.evaluate(() => document.querySelector(".thread")!.scrollTo(0, 1e6))
    await page.locator("body").click({ position: { x: 5, y: 5 } })
    await page.keyboard.press("j")
    await expect.poll(() => inThreadView(page, "#m2 mark.kept")).toBe(true)
    await page.keyboard.press("j")
    await expect.poll(() => inThreadView(page, "#m30 mark.kept")).toBe(true)
    await page.keyboard.press("k")
    await expect.poll(() => inThreadView(page, "#m2 mark.kept")).toBe(true)
  })

  test("notes reorder with the keyboard and delete with Delete", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await selectText(page, "#m4 .msg-body p")
    await page.keyboard.press("n")
    await expect(notes(page).first()).toContainText("That's expected.")
    await notes(page).first().getByRole("button", { name: "Move note", exact: true }).focus()
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Space")
    await expect(notes(page).first()).toContainText("Start from the repo")
    await notes(page).first().getByRole("button", { name: /^Note from/ }).focus()
    await page.keyboard.press("Delete")
    await expect(notes(page)).toHaveCount(1)
    await expect(page.locator("#m2 mark.kept")).toHaveCount(0)
  })

  test("notes reorder by dragging their handle", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await selectText(page, "#m4 .msg-body p")
    await page.keyboard.press("n")
    await notes(page).nth(1).hover()
    const handle = (await notes(page).nth(1).getByRole("button", { name: "Move note", exact: true }).boundingBox())!
    const first = (await notes(page).nth(0).boundingBox())!
    const x = handle.x + handle.width / 2
    const y = handle.y + handle.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= 20; i++) await page.mouse.move(x, y - (i * (y - first.y + 10)) / 20)
    await page.mouse.up()
    await expect(notes(page).first()).toContainText("Start from the repo")
  })

  test("dragging a note's text opens it instead of moving it", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await selectText(page, "#m4 .msg-body p")
    await page.keyboard.press("n")
    const second = (await notes(page).nth(1).boundingBox())!
    const first = (await notes(page).nth(0).boundingBox())!
    await page.mouse.move(second.x + 60, second.y + 20)
    await page.mouse.down()
    for (let i = 1; i <= 20; i++) await page.mouse.move(second.x + 60, second.y + 20 - (i * (second.y - first.y + 10)) / 20)
    await page.mouse.up()
    await expect(notes(page).first()).toContainText("That's expected.")
  })

  test("the remove button deletes a note without opening it", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    const before = await threadScrollTop(page)
    await notes(page).first().hover()
    await notes(page).first().locator(".card-remove").click()
    await expect(notes(page)).toHaveCount(0)
    expect(await threadScrollTop(page)).toBe(before)
  })

  test("notes survive a reload", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await page.reload()
    await expect(notes(page)).toHaveCount(1)
    await expect(page.locator("#m2 mark.kept").first()).toBeVisible()
  })
})

test.describe("search", () => {
  test("Cmd+K finds a line in the thread and jumps to it", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+k")
    const input = page.getByRole("combobox", { name: "Search notes and the thread" })
    await expect(input).toBeFocused()
    await input.fill("Manage Funds")
    await page.keyboard.press("Enter")
    await expect(page.getByRole("dialog")).toBeHidden()
    await expect.poll(() => inThreadView(page, "#m42")).toBe(true)
  })

  test("notes are listed first", async ({ page }) => {
    await selectText(page, "#m2 .msg-body p")
    await page.keyboard.press("n")
    await page.keyboard.press("ControlOrMeta+k")
    const options = page.getByRole("dialog").getByRole("option")
    await expect(options.first()).toContainText("Start from the repo")
  })
})

test("the highlight input still loads at /", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveTitle("Highlight input")
})

test.describe("theme", () => {
  for (const path of ["/", "/notes"]) {
    test(`the theme switch on ${path} applies and remembers a choice`, async ({ page }) => {
      await page.goto(path)
      const theme = page.getByRole("radiogroup", { name: "Theme" })
      await expect(theme.getByRole("radio", { name: "System" })).toBeChecked()
      await theme.getByRole("radio", { name: "Dark" }).click()
      await expect(page.locator("html")).toHaveAttribute("data-color-scheme", "dark")
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
      await page.reload()
      await expect(page.locator("html")).toHaveAttribute("data-color-scheme", "dark")
      await expect(theme.getByRole("radio", { name: "Dark" })).toBeChecked()
      await theme.getByRole("radio", { name: "Light" }).click()
      await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe(bg)
    })
  }
})

test("the Save note bar shows its N shortcut", async ({ page }) => {
  await page.goto("/notes")
  await selectText(page, "#m2 .msg-body p")
  const save = page.getByRole("button", { name: "Save note" })
  await expect(save).toHaveAttribute("aria-keyshortcuts", "N")
  await expect(save.locator("kbd")).toHaveText("N")
})

test.describe("rich answers", () => {
  test("the recap's tabs, thinking, meter, files and waterfall work", async ({ page }) => {
    await page.goto("/notes")
    await scrollToMessage(page, "m92")
    const run = page.getByRole("tablist", { name: "Run it" })
    await run.getByRole("tab", { name: "Test" }).click()
    await expect(page.locator("#m92").getByRole("tabpanel")).toContainText("npm run test:e2e")

    const files = page.getByRole("tree", { name: "Files the notes demo adds" })
    await expect(files.getByRole("treeitem", { name: /notes-list\.ts/ })).toBeVisible()
    await files.getByRole("treeitem", { name: /^_components/ }).locator(".w-tree-label").first().click()
    await expect(files.getByRole("treeitem", { name: /notes-list\.ts/ })).toBeHidden()

    await scrollToMessage(page, "m90")
    await expect(page.getByRole("treegrid", { name: /Page load/ }).getByRole("row")).not.toHaveCount(0)

    await scrollToMessage(page, "m86")
    await page.locator("#m86").getByRole("button", { name: /^Thought for/ }).click()
    await expect(page.locator("#m86 .w-thinking-panel")).toContainText("retro")
    await expect(page.locator("#m86").getByRole("meter", { name: "Exa searches this month" })).toHaveAttribute("aria-valuenow", "1000")
    await expect(page.getByRole("list", { name: "Launch week" }).getByRole("listitem")).toHaveCount(5)
  })

  test("text around a widget can still be saved as a note", async ({ page }) => {
    await page.goto("/notes")
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await selectText(page, "#m88 .msg-body p", "#m88 .msg-body p:last-of-type")
    await page.keyboard.press("n")
    await expect(page.getByRole("list", { name: "Notes" }).getByRole("listitem")).toHaveCount(1)
    await expect(page.locator("#m88 mark.kept").first()).toBeVisible()
  })
})
