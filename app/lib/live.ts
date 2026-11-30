import { addCompany, type Company, findCompanies, TOPICS } from "./companies"
import type { LiveCompany } from "./exa"

// Capitalised words that start questions or name things that aren't companies.
const SKIP = new Set(
  [
    "how", "what", "why", "when", "where", "who", "which", "whose", "is", "are", "was", "were", "do", "does", "did", "can", "could",
    "should", "would", "will", "has", "have", "had", "the", "a", "an", "i", "i'm", "in", "on", "at", "for", "to", "of", "and", "or",
    "but", "vs", "versus", "compare", "tell", "show", "give", "summarize", "summarise", "explain", "list", "find", "please", "my",
    "our", "their", "its", "it", "this", "that", "these", "those", "any", "all", "some", "q1", "q2", "q3", "q4", "h1", "h2", "fy",
    "ai", "us", "usa", "eu", "uk", "ceo", "cfo", "coo", "ipo", "etf", "gdp", "api", "ui", "ok", "yoy", "qoq", "ttm", "esg",
    "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december",
    "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "today", "yesterday", "tomorrow",
    ...TOPICS.map((t) => t.toLowerCase()),
  ]
)

const PHRASE = /\$[A-Za-z]{1,6}(?![\p{L}\p{N}])|(?<![\p{L}\p{N}$])\p{Lu}[\p{L}\p{N}&'.-]*(?:[ ]\p{Lu}[\p{L}\p{N}&'.-]*){0,2}/gu

/** Words in `text` that might be a company the built-in list doesn't know: cashtags and capitalised names. */
export function candidates(text: string): string[] {
  const found = new Map<string, string>() // by lower case, so "Youtube" and "YouTube" are one lookup
  for (const [match] of text.matchAll(PHRASE)) {
    // "Rivian's" is looked up as Rivian, so the pill stops before the 's, like built-in names.
    const words = match.split(" ").map((w) => w.replace(/['’]s$/, "").replace(/[.'’-]+$/, ""))
    while (words.length && SKIP.has(words[0].toLowerCase())) words.shift()
    while (words.length && SKIP.has(words.at(-1)!.toLowerCase())) words.pop()
    const phrase = words.join(" ")
    if (phrase.replace(/^\$/, "").length < 2 || findCompanies(phrase).length || rejected.has(phrase.toLowerCase())) continue
    if (!found.has(phrase.toLowerCase())) found.set(phrase.toLowerCase(), phrase)
  }
  return [...found.values()]
}

/** True once Exa has answered for `name`, either way; false while unchecked or after a failed lookup. */
export const checked = (name: string) => rejected.has(name.toLowerCase()) || findCompanies(name).length > 0

const lookups = new Map<string, Promise<Company | null>>()
// Names Exa said aren't listed companies. Left out of candidates, so they don't take the place of
// names further along the text that haven't been checked yet.
const rejected = new Set<string>()
let paused = false

/** True after the server said live lookups are paused (no Exa key, or out of credits). Names on
 * the server's saved list still come back as companies then. */
export const lookupsPaused = () => paused

/** Asks Exa whether `text` is a listed company; adds it to the known companies when it is. */
export function checkName(text: string): Promise<Company | null> {
  const key = text.toLowerCase()
  let pending = lookups.get(key)
  if (!pending) {
    pending = queued(() => fetch(`/api/company?q=${encodeURIComponent(text)}`))
      .then((response) => {
        if (response.status === 503) paused = true
        if (!response.ok) throw new Error(String(response.status))
        return response.json() as Promise<{ company: LiveCompany | null; saved?: boolean; paused?: boolean }>
      })
      .then(({ company, saved, paused: nowPaused }) => {
        paused = !!nowPaused
        if (company) return addCompany(toCompany(company, text, saved))
        rejected.add(key)
        return null
      })
      .catch(() => {
        lookups.delete(key) // try again next time rather than remembering an outage
        return null
      })
    lookups.set(key, pending)
  }
  return pending
}

// At most two lookups at a time, so a pasted paragraph doesn't fire a burst at Exa.
let running = 0
const waiting: (() => void)[] = []
async function queued<T>(task: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((resolve) => waiting.push(resolve))
  running++
  try {
    return await task()
  } finally {
    running--
    waiting.shift()?.()
  }
}

function toCompany(c: LiveCompany, typed: string, saved = false): Company {
  const alias = typed.replace(/^\$/, "")
  // "Netflix Studios" can come back as NFLX: treat it as another name for the company we know.
  const known = findCompanies(c.ticker).find((m) => m.start === 0 && m.end === c.ticker.length)?.item
  if (known) return { ...known, aliases: [alias] }
  return {
    id: `live-${c.ticker.toLowerCase()}`,
    name: c.name,
    description: c.description,
    logo: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(c.domain)}&sz=64`,
    brand: "#52525b",
    ink: "#3f3f46",
    neutral: true,
    aliases: [...new Set([alias, c.name])].filter((a) => a.toUpperCase() !== c.ticker),
    tickers: [c.ticker],
    live: { exchange: c.exchange, domain: c.domain, saved },
  }
}
