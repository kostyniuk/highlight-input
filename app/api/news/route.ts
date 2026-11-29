import { exaReady, recentNews } from "../../lib/exa"

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const name = params.get("name")?.trim() ?? ""
  const ticker = params.get("ticker")?.trim() ?? ""
  if (!name || name.length > 60 || ticker.length > 12) return Response.json({ items: [] }, { status: 400 })
  // 503 tells the page live lookups are paused (no key or no credits), so it can say so.
  if (!exaReady()) return paused()
  let items
  try {
    items = await recentNews(name, ticker)
  } catch (error) {
    if (!exaReady()) return paused()
    console.error(error)
    return Response.json({ items: [] }, { status: 502 })
  }
  return Response.json({ items }, { headers: { "cache-control": "public, s-maxage=43200, stale-while-revalidate=86400" } })
}

const paused = () => Response.json({ items: [], paused: true }, { status: 503 })
