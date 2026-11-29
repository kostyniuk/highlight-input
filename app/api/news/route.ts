import { recentNews } from "../../lib/exa"

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const name = params.get("name")?.trim() ?? ""
  const ticker = params.get("ticker")?.trim() ?? ""
  if (!name || name.length > 60 || ticker.length > 12) return Response.json({ items: [] }, { status: 400 })
  let items
  try {
    items = await recentNews(name, ticker)
  } catch (error) {
    console.error(error)
    return Response.json({ items: [] }, { status: 502 })
  }
  return Response.json({ items }, { headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" } })
}
