export type ContextKind = "listed" | "private" | "project"
export type StatRow = { label: string; value: string; change?: number; topics?: string[] }
export type PromptPart = string | { company: string } | { command: string }
export type ContextAction = { label: string; prompt: PromptPart[]; topics?: string[] }

export type CompanyContext = {
  companyId: string
  kind: ContextKind
  name: string
  badge: string
  feature: { label: string; title: string; meta: string; summary: string; topicLines?: Record<string, string> }
  stats: { label: string; title: string; meta: string; rows: [StatRow, StatRow, StatRow] }
  visual: {
    title: string
    meta: string
    topics?: string[]
    image?: string
    chart?: { heading: string; points: number[] }
  }
  actions: ContextAction[]
}

const earnings = (revenue: [string, number], ebitda: [string, number], eps: [string, number], ebitLabel = "EBITDA est."): CompanyContext["stats"]["rows"] => [
  { label: "Revenue est.", value: revenue[0], change: revenue[1], topics: ["revenue"] },
  { label: ebitLabel, value: ebitda[0], change: ebitda[1], topics: ["ebitda", "margins", "margin"] },
  { label: "EPS est.", value: eps[0], change: eps[1], topics: ["eps"] },
]

const c = (company: string) => ({ company })

export const CONTEXTS: Record<string, CompanyContext> = {
  spotify: {
    companyId: "spotify",
    kind: "listed",
    name: "Spotify Technology",
    badge: "SPOT",
    feature: {
      label: "Latest event",
      title: "Morgan Stanley European TMT Conference",
      meta: "19 November",
      summary: "Growth ambitions hinge on pricing, add-ons and disciplined AI costs through 2030.",
      topicLines: {
        margins: "Gross margin expansion continues, with marketplace and pricing the main levers.",
        subscribers: "Subscribers grew in every region; churn stayed low after the latest price rise.",
        guidance: "Q4 guidance implies record MAU additions and a step up in operating income.",
      },
    },
    stats: { label: "Upcoming event", title: "Q4 2026", meta: "2 February · 27 analysts", rows: earnings(["5.23B", 15.4], ["846M", 16.6], ["3.28", -26.0]) },
    visual: {
      title: "Monthly active users",
      meta: "Last 10 quarters",
      topics: ["guidance", "outlook"],
      chart: { heading: "MAU (M)", points: [602, 615, 626, 640, 675, 678, 696, 713, 751, 768] },
    },
    actions: [
      { label: "Summarize the TMT talk", prompt: ["Summarize ", c("spotify"), "'s Morgan Stanley TMT talk"] },
      { label: "Q4 vs. consensus", prompt: ["How does ", c("spotify"), " Q4 guidance compare to consensus?"], topics: ["guidance"] },
      { label: "Pricing mentions", prompt: ["Where did ", c("spotify"), " management mention pricing this year?"], topics: ["pricing"] },
      { label: "AI cost outlook", prompt: ["What has ", c("spotify"), " said about AI costs?"], topics: ["ai costs"] },
    ],
  },
  nike: {
    companyId: "nike",
    kind: "listed",
    name: "Nike, Inc.",
    badge: "NKE",
    feature: {
      label: "Latest event",
      title: "Q1 FY27 earnings call",
      meta: "1 October",
      summary: "Turnaround on track: wholesale rebuilt, inventory clean, margins still under pressure from promotions.",
      topicLines: {
        margins: "Gross margin fell 220 bps on markdowns, with recovery guided for the second half.",
        guidance: "Guidance calls for revenue down low single digits next quarter before growth resumes.",
      },
    },
    stats: { label: "Upcoming event", title: "Q2 FY27", meta: "18 December · 31 analysts", rows: earnings(["12.4B", -2.1], ["1.31B", -9.4], ["0.48", -18.6]) },
    visual: { title: "Gross margin by quarter", meta: "Last 10 quarters", topics: ["margins", "margin"], chart: { heading: "Gross margin %", points: [44.1, 44.6, 45.2, 44.7, 43.9, 43.1, 42.4, 41.8, 41.2, 41.9] } },
    actions: [
      { label: "Summarize the latest call", prompt: ["Summarize ", c("nike"), "'s latest earnings call"] },
      { label: "Margin recovery", prompt: ["When does ", c("nike"), " expect gross margins to recover?"], topics: ["margins", "margin"] },
      { label: "Inventory trend", prompt: ["How has ", c("nike"), " inventory changed this year?"] },
    ],
  },
  apple: {
    companyId: "apple",
    kind: "listed",
    name: "Apple Inc.",
    badge: "AAPL",
    feature: {
      label: "Latest event",
      title: "Q4 FY26 earnings call",
      meta: "30 October",
      summary: "Record Services revenue and a strong iPhone cycle offset softer Mac and wearables.",
      topicLines: {
        margins: "Services gross margin reached a record 76%, lifting the company margin to 47%.",
        guidance: "December-quarter guidance points to low double-digit growth, led by iPhone.",
      },
    },
    stats: { label: "Upcoming event", title: "Q1 FY27", meta: "29 January · 42 analysts", rows: earnings(["138.2B", 10.8], ["49.6B", 12.1], ["2.67", 13.2]) },
    visual: { title: "Services revenue", meta: "Last 10 quarters", topics: ["revenue"], chart: { heading: "Services revenue ($B)", points: [22.3, 23.1, 23.9, 24.2, 25.0, 26.3, 27.4, 28.2, 29.5, 30.8] } },
    actions: [
      { label: "Summarize the latest call", prompt: ["Summarize ", c("apple"), "'s latest earnings call"] },
      { label: "Services growth", prompt: ["What is driving ", c("apple"), " Services revenue growth?"], topics: ["revenue"] },
      { label: "Buyback pace", prompt: ["How much stock has ", c("apple"), " bought back this year?"], topics: ["buybacks"] },
    ],
  },
  nvidia: {
    companyId: "nvidia",
    kind: "listed",
    name: "NVIDIA Corporation",
    badge: "NVDA",
    feature: {
      label: "Latest event",
      title: "Q3 FY27 earnings call",
      meta: "19 November",
      summary: "Data Center demand still exceeds supply; next-generation systems ramping faster than the last.",
      topicLines: {
        margins: "Gross margin held at 74% despite the new platform ramp, ahead of guidance.",
        guidance: "Q4 guidance implies another sequential record, with supply the main constraint.",
        capex: "Hyperscaler capex plans for next year point to continued Data Center growth.",
      },
    },
    stats: { label: "Upcoming event", title: "Q4 FY27", meta: "25 February · 58 analysts", rows: earnings(["71.8B", 82.3], ["47.1B", 88.9], ["1.18", 84.4]) },
    visual: { title: "Data Center revenue", meta: "Last 10 quarters", topics: ["revenue", "capex"], chart: { heading: "Data Center revenue ($B)", points: [14.5, 18.4, 22.6, 26.3, 30.8, 35.6, 39.1, 47.5, 54.2, 61.0] } },
    actions: [
      { label: "Summarize the latest call", prompt: ["Summarize ", c("nvidia"), "'s latest earnings call"] },
      { label: "Supply constraints", prompt: ["What did ", c("nvidia"), " say about supply constraints?"] },
      { label: "Q4 vs. consensus", prompt: ["How does ", c("nvidia"), " Q4 guidance compare to consensus?"], topics: ["guidance"] },
    ],
  },
  tesla: {
    companyId: "tesla",
    kind: "listed",
    name: "Tesla, Inc.",
    badge: "TSLA",
    feature: {
      label: "Latest event",
      title: "Q3 2026 earnings call",
      meta: "22 October",
      summary: "Deliveries rebounded on lower prices; energy storage now the fastest-growing segment.",
      topicLines: {
        margins: "Automotive gross margin ex-credits slipped to 15.8% as price cuts offset cost savings.",
        pricing: "Management signalled no further price cuts this year, pointing to steady demand.",
      },
    },
    stats: { label: "Upcoming event", title: "Q4 2026", meta: "28 January · 39 analysts", rows: earnings(["28.9B", 12.6], ["4.12B", 6.3], ["0.79", -4.2]) },
    visual: { title: "Automotive gross margin", meta: "Last 10 quarters", topics: ["margins", "margin", "pricing"], chart: { heading: "Auto gross margin %", points: [25.9, 22.6, 18.7, 18.1, 17.4, 16.4, 16.9, 17.1, 16.2, 15.8] } },
    actions: [
      { label: "Summarize the latest call", prompt: ["Summarize ", c("tesla"), "'s latest earnings call"] },
      { label: "Pricing strategy", prompt: ["How has ", c("tesla"), " changed its pricing this year?"], topics: ["pricing"] },
      { label: "Energy storage growth", prompt: ["How fast is ", c("tesla"), " energy storage growing?"] },
    ],
  },
  netflix: {
    companyId: "netflix",
    kind: "listed",
    name: "Netflix, Inc.",
    badge: "NFLX",
    feature: {
      label: "Latest event",
      title: "Q3 2026 earnings interview",
      meta: "16 October",
      summary: "Ads tier reached scale, live events drove engagement, and pricing power held across regions.",
      topicLines: {
        pricing: "Price rises in 12 markets were absorbed with no visible increase in churn.",
        margins: "Operating margin guidance for the year was raised to 29%.",
        subscribers: "The ads tier now accounts for over half of sign-ups where it is offered.",
      },
    },
    stats: { label: "Upcoming event", title: "Q4 2026", meta: "20 January · 44 analysts", rows: earnings(["11.9B", 16.2], ["3.04B", 24.8], ["5.62", 29.1]) },
    visual: { title: "Operating margin", meta: "Last 10 quarters", topics: ["margins", "margin", "pricing"], chart: { heading: "Operating margin %", points: [18.0, 20.6, 22.4, 21.3, 22.2, 27.2, 28.1, 27.4, 29.6, 30.1] } },
    actions: [
      { label: "Summarize the interview", prompt: ["Summarize ", c("netflix"), "'s latest earnings interview"] },
      { label: "Ads tier progress", prompt: ["How is the ", c("netflix"), " ads tier performing?"] },
      { label: "Pricing power", prompt: ["What has ", c("netflix"), " said about pricing and churn?"], topics: ["pricing", "churn"] },
    ],
  },
  volvo: {
    companyId: "volvo",
    kind: "listed",
    name: "Volvo Car AB",
    badge: "VOLCAR B",
    feature: {
      label: "Latest event",
      title: "Q3 2026 interim report",
      meta: "23 October",
      summary: "Electrified models passed half of sales; tariffs and pricing pressure weighed on profitability.",
      topicLines: {
        margins: "EBIT margin narrowed to 4.1%, hit by tariffs and a weaker product mix.",
        guidance: "Full-year retail sales guidance was cut to flat, from low single-digit growth.",
      },
    },
    stats: { label: "Upcoming event", title: "Q4 2026", meta: "5 February · 18 analysts", rows: earnings(["SEK 104B", -3.4], ["SEK 4.6B", -21.0], ["SEK 1.21", -24.5], "EBIT est.") },
    visual: { title: "Retail sales by quarter", meta: "Thousand cars", chart: { heading: "Retail sales (k)", points: [161, 172, 168, 189, 176, 181, 174, 192, 170, 177] } },
    actions: [
      { label: "Summarize the report", prompt: ["Summarize ", c("volvo"), "'s latest interim report"] },
      { label: "Tariff impact", prompt: ["How are tariffs affecting ", c("volvo"), " margins?"], topics: ["margins"] },
      { label: "EV share", prompt: ["How has ", c("volvo"), " electrified share changed?"] },
    ],
  },
  hm: {
    companyId: "hm",
    kind: "listed",
    name: "H & M Hennes & Mauritz AB",
    badge: "HM B",
    feature: {
      label: "Latest event",
      title: "Nine-month report",
      meta: "25 September",
      summary: "Gross margin improved on lower sourcing costs, while sales growth stayed muted in local currency.",
      topicLines: {
        margins: "Gross margin rose to 56.9%, its highest third quarter in five years.",
        dividend: "The board reaffirmed its dividend policy and the ongoing buyback programme.",
      },
    },
    stats: { label: "Upcoming event", title: "Full-year report", meta: "29 January · 22 analysts", rows: earnings(["SEK 61.2B", 1.8], ["SEK 4.9B", 9.6], ["SEK 2.14", 11.4], "EBIT est.") },
    visual: { title: "Gross margin", meta: "Last 10 quarters", topics: ["margins", "margin"], chart: { heading: "Gross margin %", points: [49.1, 51.2, 53.4, 54.0, 52.3, 55.1, 56.3, 55.4, 53.8, 56.9] } },
    actions: [
      { label: "Summarize the report", prompt: ["Summarize ", c("hm"), "'s nine-month report"] },
      { label: "Margin drivers", prompt: ["What drove ", c("hm"), " gross margin higher?"], topics: ["margins", "margin"] },
      { label: "Dividend outlook", prompt: ["What is ", c("hm"), " dividend outlook?"], topics: ["dividend"] },
    ],
  },
  airbnb: {
    companyId: "airbnb",
    kind: "listed",
    name: "Airbnb, Inc.",
    badge: "ABNB",
    feature: {
      label: "Latest event",
      title: "Q3 2026 earnings call",
      meta: "6 November",
      summary: "Nights booked grew 9%; new services and experiences launched in 100 cities.",
      topicLines: {
        guidance: "Q4 guidance points to revenue growth of 8-10% with stable EBITDA margins.",
        "free cash flow": "Free cash flow over the last twelve months reached $4.6B, funding buybacks.",
      },
    },
    stats: { label: "Upcoming event", title: "Q4 2026", meta: "12 February · 36 analysts", rows: earnings(["2.71B", 9.2], ["0.71B", 11.5], ["0.78", 6.8]) },
    visual: { title: "Nights booked", meta: "Millions per quarter", topics: ["revenue"], chart: { heading: "Nights booked (M)", points: [99, 121, 113, 98, 111, 133, 123, 106, 121, 145] } },
    actions: [
      { label: "Summarize the latest call", prompt: ["Summarize ", c("airbnb"), "'s latest earnings call"] },
      { label: "New services", prompt: ["How are ", c("airbnb"), " new services performing?"] },
      { label: "Buyback pace", prompt: ["How much has ", c("airbnb"), " spent on buybacks?"], topics: ["buybacks"] },
    ],
  },
  shadcn: {
    companyId: "shadcn",
    kind: "project",
    name: "shadcn/ui",
    badge: "Open source",
    feature: {
      label: "Latest release",
      title: "CLI 3.4 · registry namespaces",
      meta: "14 November",
      summary: "Install components from any registry by namespace, with theming tokens carried across.",
      topicLines: {
        theming: "Themes now ship as registry items, so one command applies colours, radius and fonts.",
        "dark mode": "Dark mode tokens are generated alongside light ones for every registry theme.",
        accessibility: "Every component was re-audited for keyboard and screen-reader support.",
      },
    },
    stats: {
      label: "Adoption",
      title: "Project health",
      meta: "Updated weekly",
      rows: [
        { label: "GitHub stars", value: "98.4k", change: 2.1 },
        { label: "npm weekly downloads", value: "1.42M", change: 6.8 },
        { label: "Contributors", value: "512", change: 1.4 },
      ],
    },
    visual: { title: "Weekly downloads", meta: "Last 12 weeks", chart: { heading: "CLI downloads (k)", points: [1080, 1110, 1150, 1170, 1160, 1210, 1240, 1270, 1300, 1330, 1390, 1420] } },
    actions: [
      { label: "What's new in 3.4", prompt: ["What changed in ", c("shadcn"), " CLI 3.4?"] },
      { label: "Theming guide", prompt: ["How does theming work in ", c("shadcn"), "?"], topics: ["theming", "dark mode"] },
      { label: "Use with Next.js", prompt: ["How do I set up ", c("shadcn"), " with ", c("nextjs"), "?"] },
    ],
  },
  nextjs: {
    companyId: "nextjs",
    kind: "project",
    name: "Next.js",
    badge: "Open source",
    feature: {
      label: "Latest release",
      title: "Next.js 16.4",
      meta: "6 November",
      summary: "Cache Components on by default, faster Turbopack builds and partial prefetching.",
      topicLines: {
        caching: "Cache Components make caching explicit per component, replacing route-level config.",
        routing: "Partial prefetching loads only the static shell of a route until it is visited.",
        "server components": "Server Components can now stream cached and dynamic parts in one response.",
        "bundle size": "Client bundles shrank 12% on average from tree-shaken router code.",
        performance: "Turbopack production builds are up to 3x faster on large apps.",
      },
    },
    stats: {
      label: "Adoption",
      title: "Project health",
      meta: "Updated weekly",
      rows: [
        { label: "GitHub stars", value: "136k", change: 1.2 },
        { label: "npm weekly downloads", value: "11.8M", change: 4.3 },
        { label: "Open issues", value: "2,914", change: -3.1 },
      ],
    },
    visual: { title: "Weekly downloads", meta: "Last 12 weeks", topics: ["performance"], chart: { heading: "npm downloads (M)", points: [10.4, 10.6, 10.5, 10.9, 11.0, 10.8, 11.2, 11.3, 11.1, 11.5, 11.6, 11.8] } },
    actions: [
      { label: "What's new in 16.4", prompt: ["What changed in ", c("nextjs"), " 16.4?"] },
      { label: "Caching explained", prompt: ["How does caching work in ", c("nextjs"), " 16?"], topics: ["caching"] },
      { label: "Upgrade guide", prompt: ["How do I upgrade to ", c("nextjs"), " 16.4?"] },
    ],
  },
}

const cache = new Map<string, Promise<CompanyContext>>()

// Stands in for the real context API: async, cached per company.
export function loadContext(id: string): Promise<CompanyContext> {
  let pending = cache.get(id)
  if (!pending) {
    pending = new Promise((resolve) => setTimeout(() => resolve(CONTEXTS[id]), 500 + Math.random() * 300))
    cache.set(id, pending)
  }
  return pending
}
