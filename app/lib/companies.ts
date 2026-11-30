export type Company = {
  id: string
  name: string
  description: string
  logo: string
  brand: string
  ink: string
  neutral?: boolean
  aliases: string[]
  // Matched as cashtags in any case ($nvda) and bare in capitals only (NVDA), so "spot" stays a word.
  tickers?: string[]
  // Context comes live from Exa: companies found while typing, and built-in ones without sample data.
  // `saved` when it came from the saved list because Exa was unavailable.
  live?: { exchange: string; domain: string; saved?: boolean }
}

export type Match<T> = {
  item: T
  start: number
  end: number
}

export const COMPANIES: Company[] = [
  { id: "nike", name: "Nike", description: "Sportswear", logo: "/logos/nike.svg", brand: "#111111", ink: "#18181b", neutral: true, aliases: ["Nike"], tickers: ["NKE"] },
  { id: "spotify", name: "Spotify", description: "Audio streaming", logo: "/logos/spotify.svg", brand: "#1ED760", ink: "#08752f", aliases: ["Spotify"], tickers: ["SPOT"] },
  { id: "apple", name: "Apple", description: "Consumer electronics", logo: "/logos/apple.svg", brand: "#000000", ink: "#18181b", neutral: true, aliases: ["Apple"], tickers: ["AAPL"] },
  { id: "nvidia", name: "NVIDIA", description: "Chips and AI computing", logo: "/logos/nvidia.svg", brand: "#76B900", ink: "#367400", aliases: ["NVIDIA"], tickers: ["NVDA"] },
  { id: "tesla", name: "Tesla", description: "Electric vehicles", logo: "/logos/tesla.svg", brand: "#CC0000", ink: "#c10000", aliases: ["Tesla"], tickers: ["TSLA"] },
  { id: "netflix", name: "Netflix", description: "Video streaming", logo: "/logos/netflix.svg", brand: "#E50914", ink: "#cb0000", aliases: ["Netflix"], tickers: ["NFLX"] },
  { id: "volvo", name: "Volvo", description: "Cars and trucks", logo: "/logos/volvo.svg", brand: "#003057", ink: "#003057", aliases: ["Volvo Cars", "Volvo"] },
  { id: "hm", name: "H&M", description: "Fashion retail", logo: "/logos/hm.svg", brand: "#E50010", ink: "#cb0000", aliases: ["H&M"] },
  { id: "airbnb", name: "Airbnb", description: "Travel marketplace", logo: "/logos/airbnb.svg", brand: "#FF5A5F", ink: "#c51a30", aliases: ["Airbnb"], tickers: ["ABNB"] },
  { id: "shadcn", name: "shadcn/ui", description: "UI component library", logo: "/logos/shadcn.svg", brand: "#09090B", ink: "#18181b", neutral: true, aliases: ["shadcn/ui", "shadcn"] },
  { id: "nextjs", name: "Next.js", description: "React framework by Vercel", logo: "/logos/nextjs.svg", brand: "#000000", ink: "#18181b", neutral: true, aliases: ["Next.js", "NextJS"] },
  // Private, so no ticker or sample earnings: its panel shows live news from Exa.
  { id: "vercel", name: "Vercel", description: "Frontend cloud", logo: "/logos/vercel.svg", brand: "#000000", ink: "#18181b", neutral: true, aliases: ["Vercel"], live: { exchange: "Private", domain: "vercel.com" } },
  { id: "microsoft", name: "Microsoft", description: "Software and cloud", logo: "/logos/microsoft.svg", brand: "#0078D4", ink: "#0067b8", aliases: ["Microsoft"], tickers: ["MSFT"] },
  { id: "amazon", name: "Amazon", description: "E-commerce and cloud", logo: "/logos/amazon.svg", brand: "#FF9900", ink: "#a85a00", aliases: ["Amazon"], tickers: ["AMZN"] },
  { id: "alphabet", name: "Alphabet", description: "Search, ads and cloud", logo: "/logos/alphabet.svg", brand: "#4285F4", ink: "#1a5fd0", aliases: ["Alphabet", "Google"], tickers: ["GOOGL", "GOOG"] },
  { id: "meta", name: "Meta", description: "Social apps and AI", logo: "/logos/meta.svg", brand: "#0467DF", ink: "#0459c2", aliases: ["Meta Platforms", "Meta", "Facebook"], tickers: ["META"] },
  { id: "amd", name: "AMD", description: "Chips", logo: "/logos/amd.svg", brand: "#ED1C24", ink: "#c8102e", aliases: ["AMD"], tickers: ["AMD"] },
  { id: "intel", name: "Intel", description: "Chips", logo: "/logos/intel.svg", brand: "#0071C5", ink: "#005fa3", aliases: ["Intel"], tickers: ["INTC"] },
  { id: "broadcom", name: "Broadcom", description: "Chips and infrastructure software", logo: "/logos/broadcom.svg", brand: "#E31837", ink: "#b8132c", aliases: ["Broadcom"], tickers: ["AVGO"] },
  { id: "samsung", name: "Samsung", description: "Electronics and memory chips", logo: "/logos/samsung.svg", brand: "#1428A0", ink: "#1428a0", aliases: ["Samsung Electronics", "Samsung"] },
  { id: "uber", name: "Uber", description: "Rides and delivery", logo: "/logos/uber.svg", brand: "#000000", ink: "#18181b", neutral: true, aliases: ["Uber"], tickers: ["UBER"] },
  { id: "shopify", name: "Shopify", description: "Commerce platform", logo: "/logos/shopify.svg", brand: "#7AB55C", ink: "#3f7327", aliases: ["Shopify"], tickers: ["SHOP"] },
  { id: "palantir", name: "Palantir", description: "Data and AI software", logo: "/logos/palantir.svg", brand: "#101113", ink: "#18181b", neutral: true, aliases: ["Palantir"], tickers: ["PLTR"] },
  { id: "cocacola", name: "Coca-Cola", description: "Beverages", logo: "/logos/cocacola.svg", brand: "#D00013", ink: "#b80011", aliases: ["Coca-Cola", "Coca Cola"], tickers: ["KO"] },
  { id: "paypal", name: "PayPal", description: "Payments", logo: "/logos/paypal.svg", brand: "#002991", ink: "#002991", aliases: ["PayPal"], tickers: ["PYPL"] },
  { id: "coinbase", name: "Coinbase", description: "Crypto exchange", logo: "/logos/coinbase.svg", brand: "#0052FF", ink: "#0045d6", aliases: ["Coinbase"], tickers: ["COIN"] },
  { id: "starbucks", name: "Starbucks", description: "Coffee chain", logo: "/logos/starbucks.svg", brand: "#006241", ink: "#006241", aliases: ["Starbucks"], tickers: ["SBUX"] },
]

export const TOPICS = [
  "server components",
  "bundle size",
  "performance",
  "accessibility",
  "theming",
  "dark mode",
  "caching",
  "routing",
  "pricing",
  "AI costs",
  "margins",
  "margin",
  "guidance",
  "outlook",
  "revenue",
  "subscribers",
  "churn",
  "capex",
  "buybacks",
  "dividend",
  "free cash flow",
  "EBITDA",
  "EPS",
]

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

function wordPattern(words: string[], exactCase: boolean) {
  const alternatives = [...words].sort((a, b) => b.length - a.length).map(escape).join("|")
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{N}])`, exactCase ? "gu" : "giu")
}

function matcher<T>(entries: [string, T][], { exactCase = false } = {}) {
  const pattern = wordPattern(entries.map(([word]) => word), exactCase)
  const key = (word: string) => (exactCase ? word : word.toLowerCase())
  const byWord = new Map(entries.map(([word, item]) => [key(word), item]))
  return (text: string): Match<T>[] =>
    [...text.matchAll(pattern)].map((m) => ({
      item: byWord.get(key(m[0]))!,
      start: m.index,
      end: m.index + m[0].length,
    }))
}

function companyFinders(companies: Company[]) {
  return {
    names: matcher(companies.flatMap((c) => [...c.aliases, ...(c.tickers ?? []).map((t) => `$${t}`)].map((a) => [a, c] as [string, Company]))),
    bareTickers: matcher(
      companies.flatMap((c) => (c.tickers ?? []).map((t) => [t, c] as [string, Company])),
      { exactCase: true }
    ),
  }
}

// The built-in list, plus companies found live while the page is open.
const byId = new Map(COMPANIES.map((c) => [c.id, c]))
let finders = companyFinders(COMPANIES)

export const getCompany = (id: string) => byId.get(id)

export function addCompany(company: Company) {
  const existing = byId.get(company.id)
  if (existing) {
    existing.aliases = [...new Set([...existing.aliases, ...company.aliases])]
  } else {
    byId.set(company.id, company)
  }
  finders = companyFinders([...byId.values()])
  return byId.get(company.id)!
}

export function findCompanies(text: string): Match<Company>[] {
  const all = [...finders.names(text), ...finders.bareTickers(text)].sort((a, b) => a.start - b.start || b.end - a.end)
  // "$NVDA" also contains the bare ticker, and "AMD" is both a name and a ticker: keep the first, longest match.
  return all.filter((m, i) => !all.slice(0, i).some((prev) => m.start < prev.end))
}

export const findTopics = matcher(TOPICS.map((t) => [t, t] as [string, string]))

// Stands in for the real entity-lookup API.
export function lookupCompany(company: Company): Promise<Company> {
  return new Promise((resolve) => setTimeout(() => resolve(company), 250 + Math.random() * 200))
}
