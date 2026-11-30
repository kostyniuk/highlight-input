import { exaReady, findListedCompany } from "../../lib/exa"
import { savedCompany } from "../../lib/saved-companies"

// Looks up a name or ticker the local list doesn't know. Only short, name-like text is sent on.
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? ""
  if (!/^\$?[\p{L}\p{N}][\p{L}\p{N}&.'\- ]{0,39}$/u.test(q)) return Response.json({ company: null }, { status: 400 })
  let company
  try {
    // Asked even while Exa is paused: a name looked up before still comes from the cache.
    company = await findListedCompany(q)
  } catch (error) {
    if (exaReady()) console.error(error)
    // Exa can't answer: fall back to the saved list, briefly cached so Exa takes over when it's back.
    const saved = savedCompany(q)
    if (saved) return Response.json({ company: saved, saved: true, paused: !exaReady() }, { headers: { "cache-control": "public, s-maxage=600" } })
    // 503 tells the page live lookups are paused (no key or no credits), so it can say so.
    if (!exaReady()) return Response.json({ company: null, paused: true }, { status: 503 })
    return Response.json({ company: null }, { status: 502 })
  }
  return Response.json({ company }, { headers: { "cache-control": "public, s-maxage=86400, stale-while-revalidate=604800" } })
}
