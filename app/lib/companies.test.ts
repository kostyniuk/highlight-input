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
