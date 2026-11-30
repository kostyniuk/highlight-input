import { unstable_cache } from "next/cache"

// Server only: talks to Exa with the project's EXA_API_KEY. Results are cached per query in
// Next's data cache, which every instance shares and which survives deploys, so each name
// and news query costs Exa credits about once per cache period. ("use cache" entries live in
// one instance's memory and are dropped on every deploy.) Errors are never cached.

export type LiveCompany = {
  name: string
  ticker: string
  exchange: string
  description: string
  domain: string
}

export type NewsItem = {
  title: string
  url: string
  source: string
  publishedDate?: string
  image?: string
  highlight?: string
}

const COMPANY_SCHEMA = {
  type: "object",
  properties: {
    publicCompany: { type: "boolean", description: "True only if the text names a company whose shares trade on a stock exchange" },
    name: { type: "string", description: "The company's common name, for example Rivian or Rolls-Royce" },
    ticker: { type: "string", description: "Primary ticker symbol without exchange prefix, for example RIVN" },
    exchange: { type: "string", description: "Primary exchange, for example NASDAQ or LSE" },
    description: { type: "string", description: "What the company does in 2 to 4 words, for example Electric trucks" },
    website: { type: "string", description: "The company's main website domain, for example rivian.com" },
  },
  required: ["publicCompany", "name", "ticker", "exchange", "description", "website"],
}

// After a 402, stop asking for a while: every request would fail the same way until credits are topped up.
const PAUSE_MS = 10 * 60 * 1000
let pausedUntil = 0

/** False when Exa can't be used: no key, or out of credits recently. */
export const exaReady = () => !!process.env.EXA_API_KEY && Date.now() >= pausedUntil

// Throws instead of returning nothing, so a missing key or an Exa outage is never cached as "no match".
async function exa<T>(path: string, body: object): Promise<T> {
  const key = process.env.EXA_API_KEY
  if (!key || !exaReady()) throw new Error("Exa is unavailable")
  let response: Response
  for (let attempt = 0; ; attempt++) {
    response = await fetch(`https://api.exa.ai${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key },
      body: JSON.stringify(body),
    })
    // Exa rate-limits bursts; back off briefly rather than fail the lookup.
    if (response.status !== 429 || attempt === 2) break
    await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)))
  }
  if (response.status === 402) {
    pausedUntil = Date.now() + PAUSE_MS
    throw new Error("Exa is out of credits")
  }
  if (!response.ok) throw new Error(`Exa ${path} ${response.status}: ${await response.text().catch(() => "")}`)
  return response.json()
}

const bare = (s: string) => s.replace(/^\$/, "").toLowerCase()

/** Is `text` a listed company? Returns its name, ticker and website, or null. */
export const findListedCompany = unstable_cache(lookUpCompany, ["exa-company"], { revalidate: 7 * 24 * 3600 })

/** The latest news about a company from the past month, newest first. */
export const recentNews = unstable_cache(fetchNews, ["exa-news"], { revalidate: 12 * 3600 })

async function lookUpCompany(text: string): Promise<LiveCompany | null> {
  type Result = { output?: { content?: Record<string, unknown> }; results?: { url: string }[] }
  const cashtag = text.startsWith("$") ? text.slice(1).toUpperCase() : null
  const data = await exa<Result>("/search", {
    query: cashtag ? `${cashtag} stock ticker symbol company` : `${text} stock`,
    type: "auto",
    category: "company",
    numResults: 3,
    systemPrompt: cashtag
      ? `A user typed the cashtag "${text}" into a chat about markets: ${cashtag} is a stock ticker symbol. Find the publicly traded company with that ticker.`
      : `A user typed "${text}" into a chat about markets. Decide whether it refers to a publicly traded company. Words that are not company names, private companies and products are not.`,
    outputSchema: COMPANY_SCHEMA,
  })
  const c = data.output?.content
  if (!c || c.publicCompany !== true || typeof c.name !== "string" || typeof c.ticker !== "string") return null
  // Guard against an answer about some other company than the one typed.
  const typed = bare(text)
  const name = c.name.toLowerCase()
  // The name has to start with what was typed ("Lucid" for Lucid Group), so a plain word
  // like "Studios" can't turn into Angel Studios.
  if (bare(c.ticker) !== typed && !name.startsWith(typed) && !typed.startsWith(name.split(/[\s,]+/)[0])) return null
  const domain = String(c.website ?? "").replace(/^https?:\/\//, "").replace(/\/.*$/, "") || new URL(data.results?.[0]?.url ?? "https://example.com").hostname
  return {
    name: c.name,
    ticker: c.ticker.replace(/^\$/, "").toUpperCase(),
    exchange: String(c.exchange ?? ""),
    description: String(c.description ?? ""),
    domain: domain.replace(/^www\./, ""),
  }
}

async function fetchNews(name: string, ticker: string): Promise<NewsItem[]> {
  type Result = { results?: { title?: string; url: string; publishedDate?: string; image?: string; highlights?: string[] }[] }
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString()
  const data = await exa<Result>("/search", {
    query: ticker ? `${name} (${ticker}) company news` : `${name} news`,
    type: "auto",
    category: "news",
    numResults: 6,
    startPublishedDate: since,
    contents: { highlights: { maxCharacters: 280 } },
  })
  const seen = new Set<string>()
  return (data.results ?? [])
    // Drop topic pages such as "Anthropic | The Verge": a headline that is just the company's name.
    .filter((r) => r.title && r.title.split(/\s+[|–—-]\s+/)[0].trim().toLowerCase() !== name.toLowerCase())
    .map((r) => ({
      title: cleanTitle(r.title!),
      url: r.url,
      source: new URL(r.url).hostname.replace(/^www\./, ""),
      publishedDate: r.publishedDate,
      image: r.image,
      highlight: r.highlights?.[0] && sentenceEnd(r.highlights[0].trim()),
    }))
    .sort((a, b) => (b.publishedDate ?? "").localeCompare(a.publishedDate ?? ""))
    .filter((item) => {
      // Syndicated copies of one story share a headline; keep the first.
      const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").slice(0, 40)
      return seen.has(key) ? false : (seen.add(key), true)
    })
}

// "Rivian Soars 18% | TIKR.com" → "Rivian Soars 18%"
function cleanTitle(title: string) {
  let clean = title.trim()
  for (let next = clean; ; clean = next) {
    next = clean.replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/, "")
    if (next === clean || next.length < 20) return clean
  }
}

// Highlights stop at a character count; end them on a full sentence or an ellipsis.
function sentenceEnd(text: string) {
  if (/[.!?…"”]$/.test(text)) return text
  const stop = text.lastIndexOf(". ")
  return stop > text.length * 0.5 ? text.slice(0, stop + 1) : `${text.replace(/\s+\S*$/, "")}…`
}
