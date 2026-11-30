import { type Company, getCompany } from "./companies"
import type { NewsItem } from "./exa"

export type ContextKind = "listed" | "private" | "project" | "live"
export type StatRow = { label: string; value: string; change?: number; topics?: string[]; url?: string }
export type PromptPart = string | { company: string } | { command: string }
export type ContextAction = { label: string; prompt: PromptPart[]; topics?: string[] }

export type CompanyContext = {
  companyId: string
  kind: ContextKind
  name: string
  badge: string
  feature: { label: string; title: string; meta: string; summary: string; topicLines?: Record<string, string> }
  stats: { label: string; title: string; meta: string; rows: StatRow[] }
  visual: {
    title: string
    meta: string
    topics?: string[]
    image?: string
    chart?: { heading: string; points: number[] }
  }
  actions: ContextAction[]
  // Replaces "Live news from Exa" under the panel when the context isn't live news.
  note?: string
}

const earnings = (revenue: [string, number], ebitda: [string, number], eps: [string, number], ebitLabel = "EBITDA est."): CompanyContext["stats"]["rows"] => [
  { label: "Revenue est.", value: revenue[0], change: revenue[1], topics: ["revenue"] },
  { label: ebitLabel, value: ebitda[0], change: ebitda[1], topics: ["ebitda", "margins", "margin"] },
  { label: "EPS est.", value: eps[0], change: eps[1], topics: ["eps"] },
]

const c = (company: string) => ({ company })

type Listed = {
  name: string
  badge: string
  latest: [title: string, date: string, summary: string]
  lines: Record<string, string>
  next: [quarter: string, meta: string]
  estimates: Parameters<typeof earnings>
  chart: [title: string, heading: string, points: number[]]
  ask: [label: string, before: string, after: string]
}

// The shorter shape for listed companies: an earnings call, the next report and one chart.
function listed(id: string, x: Listed): CompanyContext {
  const quarter = x.next[0].split(" ")[0]
  return {
    companyId: id,
    kind: "listed",
    name: x.name,
    badge: x.badge,
    feature: { label: "Latest event", title: x.latest[0], meta: x.latest[1], summary: x.latest[2], topicLines: x.lines },
    stats: { label: "Upcoming event", title: x.next[0], meta: x.next[1], rows: earnings(...x.estimates) },
    visual: { title: x.chart[0], meta: "Last 8 quarters", topics: ["revenue", "guidance"], chart: { heading: x.chart[1], points: x.chart[2] } },
    actions: [
      { label: "Summarize the latest call", prompt: ["Summarize ", c(id), "'s latest earnings call"] },
      { label: `${quarter} vs. consensus`, prompt: ["How does ", c(id), ` ${quarter} guidance compare to consensus?`], topics: ["guidance"] },
      { label: "Margin commentary", prompt: ["What did ", c(id), " say about margins?"], topics: ["margins", "margin"] },
      { label: x.ask[0], prompt: [x.ask[1], c(id), x.ask[2]] },
    ],
  }
}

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
  microsoft: listed("microsoft", {
    name: "Microsoft Corporation",
    badge: "MSFT",
    latest: ["Q1 FY27 earnings call", "29 October", "Azure grew faster than expected as new AI capacity came online; capex keeps rising."],
    lines: {
      margins: "Cloud gross margin dipped as AI infrastructure scales, in line with guidance.",
      guidance: "Q2 guidance calls for Azure growth in the high 30s in constant currency.",
      capex: "Capex will grow faster this fiscal year than last, mostly for AI data centers.",
    },
    next: ["Q2 FY27", "28 January · 52 analysts"],
    estimates: [["83.6B", 15.8], ["42.9B", 17.1], ["3.94", 12.6], "Operating income est."],
    chart: ["Azure growth", "Azure growth (%)", [27, 29, 31, 33, 35, 39, 40, 39]],
    ask: ["Copilot adoption", "What has ", " said about Copilot adoption?"],
  }),
  amazon: listed("amazon", {
    name: "Amazon.com",
    badge: "AMZN",
    latest: ["Q3 2026 earnings call", "30 October", "AWS growth picked up again and retail margins hit a record, helped by robotics."],
    lines: {
      margins: "North America operating margin reached a record on lower delivery costs.",
      guidance: "Q4 guidance points to a strong holiday quarter, with AWS capacity still tight.",
      capex: "AI capex keeps climbing, led by data centers and custom chips.",
    },
    next: ["Q4 2026", "5 February · 61 analysts"],
    estimates: [["213B", 11.2], ["31.4B", 22.4], ["1.94", 15.5], "Operating income est."],
    chart: ["AWS revenue", "AWS revenue ($B)", [25.0, 26.3, 27.5, 29.3, 30.9, 33.0, 35.1, 37.6]],
    ask: ["AWS backlog", "How big is ", "'s AWS backlog?"],
  }),
  alphabet: listed("alphabet", {
    name: "Alphabet",
    badge: "GOOGL",
    latest: ["Q3 2026 earnings call", "28 October", "Search revenue kept growing alongside AI Overviews; the Cloud backlog hit a record."],
    lines: {
      margins: "Operating margin expanded despite higher depreciation from AI servers.",
      guidance: "Management expects capex to rise again next year as Cloud demand outpaces supply.",
      capex: "Most of this year's capex went to servers, with data centers the rest.",
    },
    next: ["Q4 2026", "3 February · 64 analysts"],
    estimates: [["111B", 13.9], ["37.8B", 16.3], ["2.71", 14.8], "Operating income est."],
    chart: ["Google Cloud revenue", "Cloud revenue ($B)", [11.4, 12.3, 13.6, 15.2, 15.8, 17.4, 19.0, 20.9]],
    ask: ["AI in Search", "How is AI changing ", "'s Search revenue?"],
  }),
  meta: listed("meta", {
    name: "Meta Platforms",
    badge: "META",
    latest: ["Q3 2026 earnings call", "29 October", "Ad impressions and prices both rose; the AI spending outlook moved up again."],
    lines: {
      margins: "Operating margin held above 40% even as Reality Labs losses widened.",
      guidance: "Q4 revenue guidance came in above consensus, with expenses growing faster next year.",
      capex: "Capex guidance was raised again for AI training clusters.",
    },
    next: ["Q4 2026", "28 January · 63 analysts"],
    estimates: [["57.9B", 19.6], ["27.3B", 13.8], ["8.62", 12.4], "Operating income est."],
    chart: ["Daily active people", "Family daily actives (B)", [3.24, 3.29, 3.35, 3.43, 3.48, 3.54, 3.58, 3.62]],
    ask: ["Reality Labs losses", "How much is ", " losing on Reality Labs?"],
  }),
  amd: listed("amd", {
    name: "Advanced Micro Devices",
    badge: "AMD",
    latest: ["Q3 2026 earnings call", "4 November", "Data Center GPU sales doubled and client CPUs kept taking share."],
    lines: {
      margins: "Gross margin reached 56%, with the Instinct GPU mix the main driver.",
      guidance: "Q4 guidance implies another record quarter for Data Center.",
    },
    next: ["Q4 2026", "3 February · 48 analysts"],
    estimates: [["10.9B", 28.4], ["3.1B", 36.2], ["1.62", 50.0], "Operating income est."],
    chart: ["Data Center revenue", "Data Center revenue ($B)", [2.3, 2.8, 3.5, 3.9, 3.7, 4.3, 5.2, 6.1]],
    ask: ["GPU roadmap", "What did ", " say about its GPU roadmap?"],
  }),
  intel: listed("intel", {
    name: "Intel Corporation",
    badge: "INTC",
    latest: ["Q3 2026 earnings call", "23 October", "Foundry losses narrowed as the 18A node ramps; PC demand steadied."],
    lines: {
      margins: "Gross margin recovered to 39% as 18A yields improved.",
      guidance: "Q4 guidance is roughly flat, with data center demand offsetting softer PCs.",
    },
    next: ["Q4 2026", "29 January · 41 analysts"],
    estimates: [["14.2B", 3.1], ["2.4B", 41.2], ["0.31", 120.0], "Operating income est."],
    chart: ["Foundry operating loss", "Foundry loss ($B)", [2.5, 2.8, 2.6, 2.3, 2.0, 1.8, 1.5, 1.3]],
    ask: ["18A progress", "How is ", "'s 18A ramp going?"],
  }),
  broadcom: listed("broadcom", {
    name: "Broadcom",
    badge: "AVGO",
    latest: ["Q3 FY26 earnings call", "4 September", "Custom AI chip revenue grew over 60%; VMware software margins expanded."],
    lines: {
      margins: "Software operating margin passed 75% as VMware customers move to subscriptions.",
      guidance: "Q4 guidance calls for higher AI semiconductor revenue on custom accelerators.",
    },
    next: ["Q4 FY26", "11 December · 37 analysts"],
    estimates: [["18.1B", 29.5], ["12.2B", 31.8], ["1.93", 33.1]],
    chart: ["AI semiconductor revenue", "AI revenue ($B)", [3.1, 3.7, 4.1, 4.4, 5.2, 6.2, 7.0, 8.1]],
    ask: ["Custom chip customers", "Who are ", "'s custom AI chip customers?"],
  }),
  samsung: listed("samsung", {
    name: "Samsung Electronics",
    badge: "005930.KS",
    latest: ["Q3 2026 earnings call", "30 October", "Memory prices rose sharply on AI demand, and HBM shipments to new customers began."],
    lines: {
      margins: "Memory operating margin climbed as DRAM prices kept rising.",
      guidance: "Management expects HBM sales to more than double next year.",
    },
    next: ["Q4 2026", "29 January · 34 analysts"],
    estimates: [["₩86.4T", 14.1], ["₩17.2T", 62.3], ["₩1,980", 71.0], "Operating profit est."],
    chart: ["Memory revenue", "Memory revenue (₩T)", [17.5, 21.7, 22.7, 25.1, 23.0, 24.9, 28.6, 33.1]],
    ask: ["HBM share", "How is ", " doing in HBM?"],
  }),
  uber: listed("uber", {
    name: "Uber Technologies",
    badge: "UBER",
    latest: ["Q3 2026 earnings call", "4 November", "Trips grew 18% and free cash flow hit a record; autonomous partnerships expanded."],
    lines: {
      margins: "Adjusted EBITDA margin rose to 4.6% of gross bookings.",
      guidance: "Q4 guidance calls for gross bookings growth of 17–21%.",
    },
    next: ["Q4 2026", "10 February · 49 analysts"],
    estimates: [["14.6B", 17.9], ["2.6B", 33.5], ["0.79", -31.3]],
    chart: ["Trips", "Trips (B)", [2.6, 2.8, 2.9, 3.0, 3.1, 3.3, 3.4, 3.6]],
    ask: ["Robotaxi plans", "What is ", "'s plan for robotaxis?"],
  }),
  shopify: listed("shopify", {
    name: "Shopify",
    badge: "SHOP",
    latest: ["Q3 2026 earnings call", "4 November", "GMV grew 30%, led by Europe and offline retail; free cash flow margin held at 18%."],
    lines: {
      margins: "Gross margin dipped slightly as more merchants use Shopify Payments.",
      guidance: "Q4 guidance points to revenue growth in the mid-twenties.",
    },
    next: ["Q4 2026", "11 February · 46 analysts"],
    estimates: [["3.9B", 25.6], ["742M", 31.4], ["0.58", 29.0], "Operating income est."],
    chart: ["Gross merchandise volume", "GMV ($B)", [60.9, 75.1, 60.9, 67.2, 74.8, 94.5, 74.0, 82.5]],
    ask: ["Merchant growth", "Where is ", " adding merchants fastest?"],
  }),
  palantir: listed("palantir", {
    name: "Palantir Technologies",
    badge: "PLTR",
    latest: ["Q3 2026 earnings call", "3 November", "US commercial revenue grew over 90% on AIP; guidance was raised for the fifth quarter running."],
    lines: {
      margins: "Adjusted operating margin reached 51%.",
      guidance: "Full-year guidance was raised again, led by US commercial.",
    },
    next: ["Q4 2026", "2 February · 22 analysts"],
    estimates: [["1.48B", 55.2], ["740M", 62.9], ["0.26", 86.0], "Operating income est."],
    chart: ["US commercial revenue", "US commercial ($M)", [179, 214, 255, 306, 397, 486, 563, 640]],
    ask: ["Government vs. commercial", "How fast is ", "'s commercial business growing vs. government?"],
  }),
  cocacola: listed("cocacola", {
    name: "The Coca-Cola Company",
    badge: "KO",
    latest: ["Q3 2026 earnings call", "21 October", "Organic revenue grew 6% on pricing and mix; volumes rose in emerging markets."],
    lines: {
      margins: "Comparable operating margin expanded to 31.9%.",
      guidance: "Full-year guidance reaffirmed: 5–6% organic revenue growth.",
      pricing: "Price and mix added 4 points; management expects pricing to moderate next year.",
    },
    next: ["Q4 2026", "10 February · 25 analysts"],
    estimates: [["11.8B", 4.4], ["3.3B", 6.1], ["0.61", 5.2], "Operating income est."],
    chart: ["Organic revenue growth", "Organic growth (%)", [10, 8, 6, 5, 6, 5, 6, 6]],
    ask: ["Pricing vs. volume", "How much of ", "'s growth is pricing vs. volume?"],
  }),
  paypal: listed("paypal", {
    name: "PayPal Holdings",
    badge: "PYPL",
    latest: ["Q3 2026 earnings call", "28 October", "Branded checkout growth improved and Venmo keeps earning more per user."],
    lines: {
      margins: "Transaction margin dollars grew 7%, the main focus of the turnaround.",
      guidance: "Q4 guidance calls for mid-single-digit transaction margin growth.",
    },
    next: ["Q4 2026", "3 February · 44 analysts"],
    estimates: [["8.9B", 5.1], ["1.7B", 7.8], ["1.31", 7.4], "Operating income est."],
    chart: ["Venmo revenue", "Venmo revenue ($M)", [280, 300, 320, 350, 370, 390, 420, 450]],
    ask: ["Branded checkout", "Is ", "'s branded checkout growing again?"],
  }),
  coinbase: listed("coinbase", {
    name: "Coinbase Global",
    badge: "COIN",
    latest: ["Q3 2026 earnings call", "30 October", "Subscription revenue hit a record on stablecoin interest, and trading volumes rose."],
    lines: {
      margins: "Adjusted EBITDA margin reached 44% on higher trading volume.",
      guidance: "Q4 outlook calls for subscription and services revenue of $700–780M.",
    },
    next: ["Q4 2026", "12 February · 28 analysts"],
    estimates: [["2.1B", 18.6], ["930M", 12.1], ["1.62", -14.3]],
    chart: ["Subscription and services", "Subscription revenue ($M)", [511, 556, 599, 641, 698, 656, 747, 810]],
    ask: ["Stablecoin revenue", "How much does ", " earn from stablecoins?"],
  }),
  starbucks: listed("starbucks", {
    name: "Starbucks Corporation",
    badge: "SBUX",
    latest: ["Q4 FY26 earnings call", "28 October", "US same-store sales turned positive as the Back to Starbucks plan takes hold."],
    lines: {
      margins: "Operating margin fell as the company spent more on store staffing.",
      guidance: "Management expects margins to recover from the second half of fiscal 2027.",
    },
    next: ["Q1 FY27", "27 January · 31 analysts"],
    estimates: [["9.9B", 5.2], ["1.4B", -4.8], ["0.67", -3.4], "Operating income est."],
    chart: ["Rewards members", "US Rewards members (M)", [32.8, 33.8, 34.3, 32.8, 33.8, 34.6, 35.1, 35.8]],
    ask: ["Back to Starbucks", "Is ", "'s Back to Starbucks plan working?"],
  }),
}

const cache = new Map<string, Promise<CompanyContext>>()
const loaded = new Map<string, CompanyContext>()

/** Context for a company: the past month's news, live from Exa. Cached per company.
 * The sample data in CONTEXTS is only used for the Compare table, since Exa has no consensus estimates. */
export function loadContext(id: string): Promise<CompanyContext> {
  let pending = cache.get(id)
  if (!pending) {
    const company = getCompany(id)
    pending = (company ? liveContext(company) : delay(CONTEXTS[id], 500)).then((context) => {
      loaded.set(id, context)
      return context
    })
    cache.set(id, pending)
  }
  return pending
}

/** The context already loaded for a company, if any. */
export const contextFor = (id: string): CompanyContext | undefined => loaded.get(id)

const delay = <T,>(value: T, ms: number) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))

async function liveContext(company: Company): Promise<CompanyContext> {
  const ticker = company.tickers?.[0] ?? ""
  const params = new URLSearchParams({ name: company.name, ticker })
  const response = await fetch(`/api/news?${params}`).catch(() => null)
  const id = company.id
  // Exa is paused (no key or out of credits): show the sample data instead, and say so.
  const paused = response?.status === 503
  if (paused && CONTEXTS[id]) return { ...CONTEXTS[id], note: "Sample data while live news is paused" }
  const items: NewsItem[] = response?.ok ? ((await response.json()).items ?? []) : []
  const [top, ...rest] = items
  // The picture card shows a different story than the headline when one has an image.
  const pictured = rest.find((item) => item.image) ?? (top?.image ? top : undefined)
  return {
    companyId: id,
    kind: "live",
    name: CONTEXTS[id]?.name ?? company.name,
    badge: ticker || CONTEXTS[id]?.badge || (company.live?.exchange ?? ""),
    feature: top
      ? { label: "Latest news", title: top.title, meta: `${top.source} · ${ago(top.publishedDate)}`, summary: top.highlight ?? "" }
      : {
          label: "Latest news",
          title: response?.ok ? "Nothing in the past month" : paused ? "Live news is paused" : "News is unavailable right now",
          meta: paused ? company.description : "Exa",
          summary: paused ? "News comes live from Exa, which is paused right now. The company details come from a saved list." : "",
        },
    stats: paused
      ? {
          label: "Company",
          title: company.name,
          meta: company.description,
          rows: [
            { label: "Ticker", value: ticker },
            { label: "Exchange", value: company.live?.exchange ?? "" },
            ...(company.live?.domain ? [{ label: "Website", value: company.live.domain, url: `https://${company.live.domain}` }] : []),
          ],
        }
      : {
          label: "In the news",
          title: "Past 30 days",
          meta: `${items.length} articles`,
          rows: rest.slice(0, 4).map((item) => ({ label: item.title, value: item.source, url: item.url })),
        },
    visual: pictured
      ? { title: pictured.title, meta: `${pictured.source} · ${ago(pictured.publishedDate)}`, image: pictured.image }
      : { title: company.name, meta: company.live?.domain ?? "" },
    actions: ticker
      ? [
          { label: "Summarize the news", prompt: ["Summarize this month's news about ", c(id)] },
          { label: "What's moving the stock", prompt: ["What's been moving ", c(id), " stock lately?"] },
          { label: "Next earnings", prompt: ["When does ", c(id), " report next, and what's expected?"] },
        ]
      : [
          { label: "Summarize the news", prompt: ["Summarize this month's news about ", c(id)] },
          { label: "Recent launches", prompt: ["What has ", c(id), " launched lately?"] },
          { label: "Competitors", prompt: ["Who does ", c(id), " compete with?"] },
        ],
    note: paused ? "Live news is paused" : undefined,
  }
}

function ago(date?: string) {
  if (!date) return "recently"
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000)
  if (days <= 0) return "today"
  if (days === 1) return "yesterday"
  return days < 7 ? `${days} days ago` : new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}
