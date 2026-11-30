import type { LiveCompany } from "./exa"

// Used only while Exa is unavailable (no key, or out of credits): a saved list of well-known
// listed companies, so names beyond the built-in ones still become pills. Exa answers first
// whenever it can.

type Saved = LiveCompany & { aliases?: string[] }

const SAVED: Saved[] = [
  { name: "Rivian", ticker: "RIVN", exchange: "NASDAQ", description: "Electric trucks", domain: "rivian.com", aliases: ["Rivian Automotive"] },
  { name: "Lucid Group", ticker: "LCID", exchange: "NASDAQ", description: "Electric cars", domain: "lucidmotors.com", aliases: ["Lucid", "Lucid Motors"] },
  { name: "Ferrari", ticker: "RACE", exchange: "NYSE", description: "Sports cars", domain: "ferrari.com" },
  { name: "General Motors", ticker: "GM", exchange: "NYSE", description: "Cars and trucks", domain: "gm.com" },
  { name: "Toyota", ticker: "TM", exchange: "NYSE", description: "Cars", domain: "toyota.com", aliases: ["Toyota Motor"] },
  { name: "Rolls-Royce", ticker: "RR", exchange: "LSE", description: "Aircraft engines", domain: "rolls-royce.com", aliases: ["Rolls-Royce Holdings", "Rolls Royce"] },
  { name: "Hermès", ticker: "RMS", exchange: "Euronext Paris", description: "Luxury goods", domain: "hermes.com", aliases: ["Hermes"] },
  { name: "LVMH", ticker: "MC", exchange: "Euronext Paris", description: "Luxury goods", domain: "lvmh.com" },
  { name: "Adidas", ticker: "ADS", exchange: "XETRA", description: "Sportswear", domain: "adidas.com" },
  { name: "Walmart", ticker: "WMT", exchange: "NYSE", description: "Retail", domain: "walmart.com" },
  { name: "Costco", ticker: "COST", exchange: "NASDAQ", description: "Warehouse retail", domain: "costco.com" },
  { name: "Target", ticker: "TGT", exchange: "NYSE", description: "Retail", domain: "target.com" },
  { name: "McDonald's", ticker: "MCD", exchange: "NYSE", description: "Fast food", domain: "mcdonalds.com", aliases: ["McDonald", "McDonalds"] },
  { name: "Disney", ticker: "DIS", exchange: "NYSE", description: "Entertainment", domain: "thewaltdisneycompany.com", aliases: ["Walt Disney"] },
  { name: "Sony", ticker: "SONY", exchange: "NYSE", description: "Electronics and games", domain: "sony.com" },
  { name: "Roblox", ticker: "RBLX", exchange: "NYSE", description: "Online games", domain: "roblox.com" },
  { name: "Reddit", ticker: "RDDT", exchange: "NYSE", description: "Online communities", domain: "reddit.com" },
  { name: "Pinterest", ticker: "PINS", exchange: "NYSE", description: "Visual discovery", domain: "pinterest.com" },
  { name: "Snap", ticker: "SNAP", exchange: "NYSE", description: "Camera and messaging", domain: "snap.com", aliases: ["Snapchat"] },
  { name: "Duolingo", ticker: "DUOL", exchange: "NASDAQ", description: "Language learning", domain: "duolingo.com" },
  { name: "Zoom", ticker: "ZM", exchange: "NASDAQ", description: "Video meetings", domain: "zoom.com", aliases: ["Zoom Communications"] },
  { name: "DoorDash", ticker: "DASH", exchange: "NASDAQ", description: "Food delivery", domain: "doordash.com" },
  { name: "Lyft", ticker: "LYFT", exchange: "NASDAQ", description: "Ride hailing", domain: "lyft.com" },
  { name: "Booking Holdings", ticker: "BKNG", exchange: "NASDAQ", description: "Online travel", domain: "bookingholdings.com", aliases: ["Booking.com"] },
  { name: "Salesforce", ticker: "CRM", exchange: "NYSE", description: "CRM software", domain: "salesforce.com" },
  { name: "Oracle", ticker: "ORCL", exchange: "NYSE", description: "Databases and cloud", domain: "oracle.com" },
  { name: "Adobe", ticker: "ADBE", exchange: "NASDAQ", description: "Creative software", domain: "adobe.com" },
  { name: "IBM", ticker: "IBM", exchange: "NYSE", description: "Enterprise IT", domain: "ibm.com" },
  { name: "SAP", ticker: "SAP", exchange: "NYSE", description: "Business software", domain: "sap.com" },
  { name: "Snowflake", ticker: "SNOW", exchange: "NYSE", description: "Data cloud", domain: "snowflake.com" },
  { name: "Datadog", ticker: "DDOG", exchange: "NASDAQ", description: "Cloud monitoring", domain: "datadoghq.com" },
  { name: "Cloudflare", ticker: "NET", exchange: "NYSE", description: "Network services", domain: "cloudflare.com" },
  { name: "Figma", ticker: "FIG", exchange: "NYSE", description: "Design software", domain: "figma.com" },
  { name: "CoreWeave", ticker: "CRWV", exchange: "NASDAQ", description: "AI cloud", domain: "coreweave.com" },
  { name: "Qualcomm", ticker: "QCOM", exchange: "NASDAQ", description: "Mobile chips", domain: "qualcomm.com" },
  { name: "Micron", ticker: "MU", exchange: "NASDAQ", description: "Memory chips", domain: "micron.com", aliases: ["Micron Technology"] },
  { name: "Arm Holdings", ticker: "ARM", exchange: "NASDAQ", description: "Chip designs", domain: "arm.com" },
  { name: "TSMC", ticker: "TSM", exchange: "NYSE", description: "Chip manufacturing", domain: "tsmc.com", aliases: ["Taiwan Semiconductor"] },
  { name: "ASML", ticker: "ASML", exchange: "NASDAQ", description: "Chipmaking machines", domain: "asml.com" },
  { name: "Ericsson", ticker: "ERIC", exchange: "NASDAQ", description: "Telecom equipment", domain: "ericsson.com" },
  { name: "Siemens", ticker: "SIE", exchange: "XETRA", description: "Industrial technology", domain: "siemens.com" },
  { name: "JPMorgan Chase", ticker: "JPM", exchange: "NYSE", description: "Banking", domain: "jpmorganchase.com", aliases: ["JPMorgan", "JP Morgan"] },
  { name: "Goldman Sachs", ticker: "GS", exchange: "NYSE", description: "Investment banking", domain: "goldmansachs.com", aliases: ["Goldman"] },
  { name: "Robinhood", ticker: "HOOD", exchange: "NASDAQ", description: "Retail trading", domain: "robinhood.com", aliases: ["Robinhood Markets"] },
  { name: "Klarna", ticker: "KLAR", exchange: "NYSE", description: "Buy now, pay later", domain: "klarna.com" },
  { name: "Circle", ticker: "CRCL", exchange: "NYSE", description: "Stablecoins", domain: "circle.com", aliases: ["Circle Internet"] },
  { name: "Novo Nordisk", ticker: "NVO", exchange: "NYSE", description: "Diabetes and obesity drugs", domain: "novonordisk.com", aliases: ["Novo"] },
  { name: "Eli Lilly", ticker: "LLY", exchange: "NYSE", description: "Pharmaceuticals", domain: "lilly.com", aliases: ["Lilly"] },
  { name: "Pfizer", ticker: "PFE", exchange: "NYSE", description: "Pharmaceuticals", domain: "pfizer.com" },
  { name: "Nestlé", ticker: "NESN", exchange: "SIX", description: "Food and drinks", domain: "nestle.com", aliases: ["Nestle"] },
  { name: "Unilever", ticker: "UL", exchange: "NYSE", description: "Consumer goods", domain: "unilever.com" },
]

/** The saved company for what was typed: a name or alias in any case, or a ticker as a cashtag or in capitals. */
export function savedCompany(text: string): LiveCompany | null {
  const cashtag = text.startsWith("$")
  const bare = text.replace(/^\$/, "")
  const lower = bare.toLowerCase()
  const found = SAVED.find(
    (c) =>
      c.name.toLowerCase() === lower ||
      c.aliases?.some((a) => a.toLowerCase() === lower) ||
      ((cashtag || bare === bare.toUpperCase()) && c.ticker === bare.toUpperCase())
  )
  return found ? { name: found.name, ticker: found.ticker, exchange: found.exchange, description: found.description, domain: found.domain } : null
}
