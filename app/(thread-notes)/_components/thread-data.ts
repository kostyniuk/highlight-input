export type Role = "user" | "ai"
export type Block = { type: "text" | "code"; text: string }
export type Message = { id: string; role: Role; blocks: Block[] }

const RAW: [Role, string][] = [
  ["user", "I want to ship the stock-chat demo this week. Where do we start?"],
  ["ai", "Start from the repo you already have. Install, run it once locally, then we deploy.\n\n```\ngit clone https://github.com/acme/stock-chat\ncd stock-chat\nnpm install\nnpm run dev -- --port 3456\n```\n\nOpen http://localhost:3456 and type a company name. If it turns into a pill, the local list works."],
  ["user", "It runs. Typing Apple makes a pill, but Rivian doesn't."],
  ["ai", "That's expected. Rivian isn't in the local list in app/lib/companies.ts, so it needs the live lookup. The lookup lives in app/api/company/route.ts and calls Exa. Without a key it returns 503 and the page says lookups are paused."],
  ["user", "Ok, how do I get an Exa key?"],
  ["ai", "The cleanest way is the Vercel Marketplace, so the key lands in your project's environment for you.\n\n```\nvercel integration add exa\nvercel env pull .env.local\n```\n\nAfter that, .env.local has EXA_API_KEY. Don't commit it; it's already in .gitignore."],
  ["user", "Done. Pills work for Rivian now 🎉"],
  ["ai", "Nice. One thing to decide now rather than later: how long to cache answers. A company's ticker doesn't change, so I'd cache lookups for 7 days and news for 12 hours. That keeps us far below the free 1,000 searches a month."],
  ["user", "Agreed, 7 days and 12 hours. Write it down somewhere."],
  ["ai", "Added to the README under Caching. In code it's two constants in app/lib/exa.ts:\n\n```\nconst COMPANY_TTL = 7 * 24 * 3600\nconst NEWS_TTL = 12 * 3600\n```"],
  ["user", "Let's deploy."],
  ["ai", "Build first, so a type error doesn't surprise you on Vercel:\n\n```\nnpm run build\nvercel deploy --prod\n```\n\nThe production URL will be https://stock-chat-acme.vercel.app."],
  ["user", "Build failed: Type error: Property 'saved' does not exist on type 'LiveCompany'."],
  ["ai", "That's the new saved flag. Add it as optional in app/lib/companies.ts:\n\n```\nlive?: { exchange: string; domain: string; saved?: boolean }\n```\n\nThen run npm run build again."],
  ["user", "Green. Deployed."],
  ["ai", "Check it in production: https://stock-chat-acme.vercel.app/api/company?q=Rivian should return RIVN on NASDAQ. If you see 503, the env var didn't reach production; run vercel env ls to check."],
  ["user", "Returns RIVN. Can we make the pill show the exchange too?"],
  ["ai", "Yes. The pill already gets exchange from the lookup. In app/components/company-pill.tsx, render it after the ticker in a muted colour. Keep it short: NASDAQ, NYSE, LSE."],
  ["user", "Looks good. Next: news in the side panel."],
  ["ai", "News comes from the same Exa key, a second endpoint: app/api/news/route.ts. It asks for the 5 latest articles from the last 30 days. Each costs one search, so the 12-hour cache matters here."],
  ["user", "How many searches do we use per visitor, roughly?"],
  ["ai", "Worst case 2 per new company: one lookup, one news. With the cache, a company seen today costs 0. At 200 visitors a day trying 3 new companies each, you'd use about 1,200 a month before caching and under 300 after."],
  ["user", "Can the pill colours follow dark mode?"],
  ["ai", "Yes. Move the colours into CSS variables on :root and redefine them under prefers-color-scheme: dark. The pill reads --pill-fill and --pill-line, so nothing else changes."],
  ["user", "Done. The caret jumps when a pill appears mid-word."],
  ["ai", "That's the composer re-rendering the whole value. Keep the caret offset before the update and restore it after, counting a pill as one character. I'd add a test that types 'apple' slowly and checks the caret stays at 5."],
  ["user", "Test added, passes. What about mobile?"],
  ["ai", "On iOS the on-screen keyboard covers the input. Use the visual viewport height for the composer's bottom offset, and make the pill hit area at least 32px tall."],
  ["user", "Should we add analytics?"],
  ["ai", "Vercel Web Analytics is enough here: page views and one custom event when a pill is created. No cookies, so no banner."],
  ["user", "Ok. And a share image for the post?"],
  ["ai", "Add app/opengraph-image.tsx that renders the composer with three pills: Apple, Rivian, NVIDIA. 1200 by 630, the same font as the app."],
  ["user", "Looks great on X. Let's write the post copy."],
  ["ai", "Lead with the moment, not the stack: \"Type a company, get a live pill.\" Then one line on how it works, then the link. Keep the video under 20 seconds and caption it, most people watch muted."],
  ["user", "Posted."],
  ["ai", "Good luck! Keep an eye on the function logs for the first hour; a spike in 5xx usually shows up there before anyone tells you."],
  ["user", "Fine. Now the post went out and traffic spiked. Lookups fail."],
  ["ai", "Let's see the error. Run:\n\n```\nvercel logs stock-chat-acme --since 30m\n```"],
  ["user", "Error: 402 NO_MORE_CREDITS from api.exa.ai"],
  ["ai", "The free credits ran out. Two things to do: top up, and make the app degrade gracefully. For the top-up, open the integration's settings: https://vercel.com/acme/~/integrations/exa. Add a payment method first, then Add funds. $3 buys about 430 searches at $7 per 1,000."],
  ["user", "I don't see a top up button."],
  ["ai", "It's under Manage Funds, but it stays disabled until a card is linked. The grey $0 box is your current balance, not an input."],
  ["user", "Ok found it. Meanwhile, can the app keep working?"],
  ["ai", "Yes. Three changes:\n\n1. Keep a saved list of about 50 well-known companies in app/lib/saved-companies.ts and fall back to it when Exa fails.\n2. Show sample news for built-in companies with a note: Sample data while live news is paused.\n3. Move the cache from use cache to unstable_cache so results survive deploys."],
  ["user", "Why didn't the cache help in the first place?"],
  ["ai", "Because use cache keeps entries in one instance's memory, keyed by the build ID. Every deploy clears it, and a new instance starts empty. unstable_cache writes to Vercel's shared data cache, which survives both."],
  ["user", "Do it."],
  ["ai", "Done in three commits. To verify after credits return:\n\n```\ncurl -s https://stock-chat-acme.vercel.app/api/company?q=Rivian\ncurl -s https://stock-chat-acme.vercel.app/api/company?q=Rivian -o /dev/null -w '%{time_total}'\n```\n\nThe second call should come back in under 50 ms, from the cache."],
  ["user", "Credits are back. Second call: 31 ms."],
  ["ai", "The cache works. You're spending 0 searches on repeat names now. I'd leave auto-recharge off and set a reminder to check the balance on the 1st of each month."],
  ["user", "What was the command to pull env vars again?"],
  ["ai", "vercel env pull .env.local. It's near the top of this thread, too. If you ever rotate the key, run it again and restart npm run dev."],
  ["user", "And the cache durations we agreed on?"],
  ["ai", "7 days for company lookups and 12 hours for news. They're the two constants in app/lib/exa.ts."],
]

export const THREAD: Message[] = RAW.map(([role, text], i) => ({
  id: `m${i + 1}`,
  role,
  blocks: text.split(/(```\n[\s\S]*?\n```)/).flatMap((part): Block[] => {
    if (part.startsWith("```")) return [{ type: "code" as const, text: part.slice(4, -4) }]
    return part
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => ({ type: "text" as const, text: p }))
  }),
}))

export type Turn = { id: string; index: number; userText: string; assistantText: string; ids: string[] }

export const TURNS: Turn[] = (() => {
  const out: Turn[] = []
  for (const m of THREAD) {
    const text = m.blocks.map((b) => b.text).join(" ").replace(/\s+/g, " ")
    if (m.role === "user" || !out.length) out.push({ id: m.id, index: out.length, userText: m.role === "user" ? text : "", assistantText: "", ids: [m.id] })
    else {
      const t = out[out.length - 1]
      t.ids.push(m.id)
      if (!t.assistantText) t.assistantText = text
    }
  }
  return out
})()

export const TURN_OF = new Map(TURNS.flatMap((t) => t.ids.map((id) => [id, t] as const)))
