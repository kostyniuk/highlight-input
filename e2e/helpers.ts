import { expect, type Page } from "@playwright/test"

/** Centre of the first or last character of an element's text, in viewport pixels. */
export function textEdge(page: Page, selector: string, which: "start" | "end") {
  return page.evaluate(
    ([selector, which]) => {
      const el = document.querySelector(selector)
      if (!el) throw new Error(`No element for ${selector}`)
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      const nodes: Text[] = []
      while (walker.nextNode()) if ((walker.currentNode as Text).data.trim()) nodes.push(walker.currentNode as Text)
      const node = which === "start" ? nodes[0] : nodes[nodes.length - 1]
      const range = document.createRange()
      const end = node.data.trimEnd().length
      range.setStart(node, which === "start" ? 0 : end - 1)
      range.setEnd(node, which === "start" ? 1 : end)
      const r = range.getBoundingClientRect()
      return { x: which === "start" ? r.left + 0.5 : r.right - 0.5, y: r.top + r.height / 2 }
    },
    [selector, which] as const
  )
}

export async function scrollToMessage(page: Page, id: string) {
  await page.evaluate((id) => document.getElementById(id)!.scrollIntoView({ block: "center" }), id)
}

/** Selects from the start of one element's text to the end of another's with the mouse. */
export async function selectText(page: Page, from: string, to = from) {
  await page.evaluate((from) => {
    const thread = document.querySelector(".thread")!
    const box = thread.getBoundingClientRect()
    const r = document.querySelector(from)!.getBoundingClientRect()
    if (r.top < box.top + 40 || r.top > box.top + box.height / 3) thread.scrollTop += r.top - box.top - 80
  }, from)
  const a = await textEdge(page, from, "start")
  const b = await textEdge(page, to, "end")
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 12 })
  await page.mouse.up()
  await expect(page.getByRole("button", { name: "Save note" })).toBeVisible()
}

/** A point on the selected text that a drag can start from. */
export function pointOnSelection(page: Page) {
  return page.evaluate(() => {
    const rects = [...getSelection()!.getRangeAt(0).getClientRects()].filter((r) => r.width > 40 && r.height > 6)
    const r = rects[Math.min(1, rects.length - 1)]
    return { x: r.left + Math.min(30, r.width / 2), y: r.top + r.height / 2 }
  })
}

export async function dragSelectionToNotes(page: Page) {
  const from = await pointOnSelection(page)
  const panel = (await page.getByRole("complementary", { name: "Notes" }).boundingBox())!
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 20, from.y + 10, { steps: 4 })
  await page.mouse.move(panel.x + panel.width / 2, panel.y + 160, { steps: 20 })
  await page.mouse.up()
}

export const threadScrollTop = (page: Page) => page.evaluate(() => document.querySelector(".thread")!.scrollTop)

/** Whether an element sits inside the visible part of the thread. */
export function inThreadView(page: Page, selector: string) {
  return page.evaluate((selector) => {
    const box = document.querySelector(".thread")!.getBoundingClientRect()
    const r = document.querySelector(selector)!.getBoundingClientRect()
    return r.top >= box.top - 1 && r.top < box.bottom
  }, selector)
}
