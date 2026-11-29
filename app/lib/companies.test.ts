import { describe, expect, test } from "vitest"
import { findCompanies, findTopics } from "./companies"

const words = (matches: { start: number; end: number }[], text: string) =>
  matches.map((m) => text.slice(m.start, m.end))

describe("findCompanies", () => {
  const names = (text: string) => words(findCompanies(text), text)

  test("finds whole-word company names, ignoring case", () => {
    expect(names("Is SHADCN built for nextjs?")).toEqual(["SHADCN", "nextjs"])
  })

  test("skips partial words while the name is still being typed", () => {
    expect(names("How is shadc")).toEqual([])
    expect(names("shadcnx and Next.jsx")).toEqual([])
  })

  test("prefers the longest alias", () => {
    const [m] = findCompanies("shadcn/ui with Next.js.")
    expect(m.item.id).toBe("shadcn")
    expect(m.end).toBe("shadcn/ui".length)
  })

  test("matches names with punctuation", () => {
    expect(names("H&M vs Nike, then Spotify.")).toEqual(["H&M", "Nike", "Spotify"])
  })

  test("prefers Volvo Cars over Volvo", () => {
    const [m] = findCompanies("Volvo Cars margins")
    expect(m.end).toBe("Volvo Cars".length)
  })

  test("doesn't treat the word next as Next.js", () => {
    expect(names("next quarter")).toEqual([])
  })

  test("finds cashtags in any case and bare tickers in capitals", () => {
    const text = "Is $nvda cheaper than MSFT or AAPL?"
    expect(findCompanies(text).map((m) => [text.slice(m.start, m.end), m.item.id])).toEqual([
      ["$nvda", "nvidia"],
      ["MSFT", "microsoft"],
      ["AAPL", "apple"],
    ])
  })

  test("leaves lowercase words that spell a ticker alone", () => {
    expect(names("spot the shop and the coin")).toEqual([])
  })

  test("finds a company once when its name is also its ticker", () => {
    expect(names("AMD vs Intel")).toEqual(["AMD", "Intel"])
  })
})

describe("findTopics", () => {
  test("finds topics and prefers the longer phrase", () => {
    const text = "thinking about pricing and AI costs?"
    expect(words(findTopics(text), text)).toEqual(["pricing", "AI costs"])
  })

  test("ignores half-typed topics", () => {
    const text = "bundle size and server comp"
    expect(words(findTopics(text), text)).toEqual(["bundle size"])
  })
})
