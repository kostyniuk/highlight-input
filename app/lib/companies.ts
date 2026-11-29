export type Company = {
  id: string
  name: string
  description: string
  logo: string
  brand: string
  ink: string
  neutral?: boolean
  aliases: string[]
}

export type Match<T> = {
  item: T
  start: number
  end: number
}

export const COMPANIES: Company[] = [
  { id: "nike", name: "Nike", description: "Sportswear", logo: "/logos/nike.svg", brand: "#111111", ink: "#18181b", neutral: true, aliases: ["Nike"] },
  { id: "spotify", name: "Spotify", description: "Audio streaming", logo: "/logos/spotify.svg", brand: "#1ED760", ink: "#08752f", aliases: ["Spotify"] },
  { id: "apple", name: "Apple", description: "Consumer electronics", logo: "/logos/apple.svg", brand: "#000000", ink: "#18181b", neutral: true, aliases: ["Apple"] },
  { id: "nvidia", name: "NVIDIA", description: "Chips and AI computing", logo: "/logos/nvidia.svg", brand: "#76B900", ink: "#367400", aliases: ["NVIDIA"] },
  { id: "tesla", name: "Tesla", description: "Electric vehicles", logo: "/logos/tesla.svg", brand: "#CC0000", ink: "#c10000", aliases: ["Tesla"] },
  { id: "netflix", name: "Netflix", description: "Video streaming", logo: "/logos/netflix.svg", brand: "#E50914", ink: "#cb0000", aliases: ["Netflix"] },
  { id: "volvo", name: "Volvo", description: "Cars and trucks", logo: "/logos/volvo.svg", brand: "#003057", ink: "#003057", aliases: ["Volvo Cars", "Volvo"] },
  { id: "hm", name: "H&M", description: "Fashion retail", logo: "/logos/hm.svg", brand: "#E50010", ink: "#cb0000", aliases: ["H&M"] },
  { id: "airbnb", name: "Airbnb", description: "Travel marketplace", logo: "/logos/airbnb.svg", brand: "#FF5A5F", ink: "#c51a30", aliases: ["Airbnb"] },
  { id: "shadcn", name: "shadcn/ui", description: "UI component library", logo: "/logos/shadcn.svg", brand: "#09090B", ink: "#18181b", neutral: true, aliases: ["shadcn/ui", "shadcn"] },
  { id: "nextjs", name: "Next.js", description: "React framework by Vercel", logo: "/logos/nextjs.svg", brand: "#000000", ink: "#18181b", neutral: true, aliases: ["Next.js", "NextJS"] },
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

function wordPattern(words: string[]) {
  const alternatives = [...words].sort((a, b) => b.length - a.length).map(escape).join("|")
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{N}])`, "giu")
}

function matcher<T>(entries: [string, T][]) {
  const pattern = wordPattern(entries.map(([word]) => word))
  const byWord = new Map(entries.map(([word, item]) => [word.toLowerCase(), item]))
  return (text: string): Match<T>[] =>
    [...text.matchAll(pattern)].map((m) => ({
      item: byWord.get(m[0].toLowerCase())!,
      start: m.index,
      end: m.index + m[0].length,
    }))
}

export const findCompanies = matcher(COMPANIES.flatMap((c) => c.aliases.map((a) => [a, c] as [string, Company])))

export const findTopics = matcher(TOPICS.map((t) => [t, t] as [string, string]))

// Stands in for the real entity-lookup API.
export function lookupCompany(company: Company): Promise<Company> {
  return new Promise((resolve) => setTimeout(() => resolve(company), 250 + Math.random() * 200))
}
