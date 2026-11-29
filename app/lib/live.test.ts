import { describe, expect, test } from "vitest"
import { candidates } from "./live"

describe("candidates", () => {
  test("picks unknown capitalised names and cashtags, skipping question words", () => {
    expect(candidates("How is Rivian doing vs $lcid and Rolls-Royce?")).toEqual(["Rivian", "$lcid", "Rolls-Royce"])
  })

  test("keeps multi-word names together", () => {
    expect(candidates("What did Goldman Sachs say?")).toEqual(["Goldman Sachs"])
  })

  test("skips companies the list already knows, topics and common abbreviations", () => {
    expect(candidates("Is NVDA or Microsoft better on EBITDA in Q4? What about AI and the US")).toEqual([])
  })
})
