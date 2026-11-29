import { exaReady, findListedCompany } from "../../lib/exa"

// Looks up a name or ticker the local list doesn't know. Only short, name-like text is sent on.
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? ""
  if (!/^\$?[\p{L}\p{N}][\p{L}\p{N}&.'\- ]{0,39}$/u.test(q)) return Response.json({ company: null }, { status: 400 })
  // 503 tells the page live lookups are paused (no key or no credits), so it can say so.
  if (!exaReady()) return paused()
  let company
  try {
    company = await findListedCompany(q)
  } catch (error) {
    if (!exaReady()) return paused()
    console.error(error)
    return Response.json({ company: null }, { status: 502 })
  }
  return Response.json({ company }, { headers: { "cache-control": "public, s-maxage=86400, stale-while-revalidate=604800" } })
}

const paused = () => Response.json({ company: null, paused: true }, { status: 503 })
