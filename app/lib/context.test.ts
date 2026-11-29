import { describe, expect, test } from "vitest"
import { COMPANIES } from "./companies"
import { CONTEXTS } from "./context"

describe("mock context", () => {
  test("every company without live context has sample context with three stat rows and at least three actions", () => {
    for (const company of COMPANIES.filter((c) => !c.live)) {
      const context = CONTEXTS[company.id]
      expect(context, company.id).toBeDefined()
      expect(context.stats.rows).toHaveLength(3)
      expect(context.actions.length).toBeGreaterThanOrEqual(3)
      expect(context.visual.image ?? context.visual.chart).toBeDefined()
    }
  })

  test("actions only reference known companies", () => {
    const ids = new Set(COMPANIES.map((c) => c.id))
    for (const context of Object.values(CONTEXTS)) {
      for (const action of context.actions) {
        for (const part of action.prompt) {
          if (typeof part !== "string" && "company" in part) expect(ids.has(part.company), part.company).toBe(true)
        }
      }
    }
  })
})
