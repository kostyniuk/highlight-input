import type { Widget } from "./widgets"

export type Role = "user" | "ai"
export type Block = { type: "text" | "code"; text: string }
// Widgets sit after a text or code block (after: -1 puts one before the first), so block indices,
// which notes are anchored to, stay the same.
export type Placed = { after: number; widget: Widget }
export type Message = { id: string; role: Role; blocks: Block[]; widgets: Placed[] }

const RAW: [Role, string][] = [
  ["user", "I want to ship the stock-chat demo this week. Where do we start?"],
  ["ai", "Start from the repo you already have. Install, run it once locally, then we deploy.\n\n```\ngit clone https://github.com/acme/stock-chat\ncd stock-chat\nnpm install\nnpm run dev -- --port 3456\n```\n\nOpen http://localhost:3456 and type a company name. If it turns into a pill, the local list works.\n\nA couple of things to check while it installs:\n\n1. Node 22 or newer. Next 16 needs it, and the build fails with a confusing ESM error on 20.\n2. No stray .env files from older experiments. The app reads only .env.local.\n3. Port 3456 is free. If something else is on it, pick any port; nothing in the app hard-codes it.\n\nIf npm install complains about peer dependencies, don't reach for --force. It's almost always an old lockfile; delete node_modules and package-lock.json once and install again."],
  ["user", "It runs. Typing Apple makes a pill, but Rivian doesn't."],
  ["ai", "That's expected. Rivian isn't in the local list in app/lib/companies.ts, so it needs the live lookup. The lookup lives in app/api/company/route.ts and calls Exa. Without a key it returns 503 and the page says lookups are paused.\n\nThe local list is deliberately small: 27 companies with logos and brand colours, so the common names feel instant. Everything else goes through the live lookup, which is slower (300 to 800 ms) and costs a search, so the composer only asks once you pause typing for 350 ms and the word looks like a name.\n\nYou can see the flow in the network tab: one request to /api/company?q=Rivian after you stop typing, then the pill appears. If you see several requests per keystroke, the debounce isn't wired and we should fix that before going live."],
  ["user", "Ok, how do I get an Exa key?"],
  ["ai", "The cleanest way is the Vercel Marketplace, so the key lands in your project's environment for you.\n\n```\nvercel integration add exa\nvercel env pull .env.local\n```\n\nAfter that, .env.local has EXA_API_KEY. Don't commit it; it's already in .gitignore.\n\nTwo things people trip on here:\n\n1. The integration creates the key for Production and Preview, but not Development. vercel env pull copies Development by default, so if the pull gives you an empty .env.local, add the variable to Development in the dashboard and pull again.\n2. Restart npm run dev after pulling. Next reads .env.local once at start-up.\n\nTo check it worked without opening the app:\n\n```\ncurl -s 'http://localhost:3456/api/company?q=Rivian'\n```\n\nYou should get JSON with RIVN and NASDAQ, not a 503."],
  ["user", "Done. Pills work for Rivian now 🎉"],
  ["ai", "Nice. One thing to decide now rather than later: how long to cache answers. A company's ticker doesn't change, so I'd cache lookups for 7 days and news for 12 hours. That keeps us far below the free 1,000 searches a month.\n\nThe trade-off is freshness. A 7-day company cache means a rename or a new listing takes up to a week to show up, which is fine for a demo. News is different: 12 hours keeps it feeling current without paying for every page view.\n\nI'd also cache negative answers, like 'Banana is not a listed company', for a day. Otherwise every visitor who types a random word costs a search."],
  ["user", "Agreed, 7 days and 12 hours. Write it down somewhere."],
  ["ai", "Added to the README under Caching. In code it's two constants in app/lib/exa.ts:\n\n```\nconst COMPANY_TTL = 7 * 24 * 3600\nconst NEWS_TTL = 12 * 3600\n```\n\nAnd the negative cache, in the same file:\n\n```\nconst MISS_TTL = 24 * 3600\n```\n\nAll three go through unstable_cache with tags, so if we ever need to purge one company we can call revalidateTag('company:rivian') from a route handler instead of redeploying."],
  ["user", "Let's deploy."],
  ["ai", "Build first, so a type error doesn't surprise you on Vercel:\n\n```\nnpm run build\nvercel deploy --prod\n```\n\nThe production URL will be https://stock-chat-acme.vercel.app.\n\nWhile it builds, a checklist for the first production deploy:\n\n1. EXA_API_KEY is set for Production in the project settings.\n2. The domain is the one you'll put in the post. Renaming later breaks every link people already shared.\n3. Web Analytics is on, so you can see whether the post actually brings people.\n4. Deployment Protection is off for Production. Previews can stay protected."],
  ["user", "Build failed: Type error: Property 'saved' does not exist on type 'LiveCompany'."],
  ["ai", "That's the new saved flag. Add it as optional in app/lib/companies.ts:\n\n```\nlive?: { exchange: string; domain: string; saved?: boolean }\n```\n\nThen run npm run build again.\n\nThe reason the build caught it and dev didn't: next dev type-checks lazily, only the files you open, while next build checks everything. Worth running npx tsc --noEmit before every push; it takes about 4 seconds on this repo."],
  ["user", "Green. Deployed."],
  ["ai", "Check it in production: https://stock-chat-acme.vercel.app/api/company?q=Rivian should return RIVN on NASDAQ. If you see 503, the env var didn't reach production; run vercel env ls to check.\n\nAlso open the page on your phone before posting. Two things that only show up there: the on-screen keyboard covering the composer, and pills that are too small to tap. Both are quick fixes, but embarrassing in a launch thread."],
  ["user", "Returns RIVN. Can we make the pill show the exchange too?"],
  ["ai", "Yes. The pill already gets exchange from the lookup. In app/components/company-pill.tsx, render it after the ticker in a muted colour. Keep it short: NASDAQ, NYSE, LSE."],
  ["user", "Looks good. Next: news in the side panel."],
  ["ai", "News comes from the same Exa key, a second endpoint: app/api/news/route.ts. It asks for the 5 latest articles from the last 30 days. Each costs one search, so the 12-hour cache matters here.\n\nThe query matters more than the endpoint. Searching just 'Rivian' returns car reviews and forum posts. What works is the company name plus the ticker, restricted to news sites, sorted by date:\n\n```\nexa.search(`${name} (${ticker}) stock news`, {\n  category: 'news',\n  numResults: 5,\n  startPublishedDate: thirtyDaysAgo,\n})\n```\n\nThen drop anything without a published date. Undated results are usually evergreen pages, not news."],
  ["user", "How many searches do we use per visitor, roughly?"],
  ["ai", "Worst case 2 per new company: one lookup, one news. With the cache, a company seen today costs 0. At 200 visitors a day trying 3 new companies each, you'd use about 1,200 a month before caching and under 300 after.\n\nTo make that concrete, at 200 visitors a day:\n\n1. Without any cache: about 1,200 lookups and 1,200 news searches a month, so roughly $17.\n2. With the 7-day and 12-hour caches: under 300 a month in total, well inside the free 1,000.\n3. If the post does well and you get 5,000 visitors in a day, the first hour is the expensive part, maybe 2,000 searches, then the cache takes over.\n\nSo the free tier covers normal days, and a spike costs a few dollars. I'd still set a spend limit before posting."],
  ["user", "Can the pill colours follow dark mode?"],
  ["ai", "Yes. Move the colours into CSS variables on :root and redefine them under prefers-color-scheme: dark. The pill reads --pill-fill and --pill-line, so nothing else changes."],
  ["user", "Done. The caret jumps when a pill appears mid-word."],
  ["ai", "That's the composer re-rendering the whole value. Keep the caret offset before the update and restore it after, counting a pill as one character. I'd add a test that types 'apple' slowly and checks the caret stays at 5.\n\nThe underlying cause is that the token input is controlled and we rebuild the whole value array on every change, so React replaces the text nodes the caret was in. Two options:\n\n1. Save and restore the caret around each update. Quick, and what I'd do this week.\n2. Only update the segment that changed. Cleaner, but it touches the matcher, the pill logic and undo.\n\nGo with 1 now and leave a note to revisit 2 if we keep building on this."],
  ["user", "Test added, passes. What about mobile?"],
  ["ai", "On iOS the on-screen keyboard covers the input. Use the visual viewport height for the composer's bottom offset, and make the pill hit area at least 32px tall."],
  ["user", "Should we add analytics?"],
  ["ai", "Vercel Web Analytics is enough here: page views and one custom event when a pill is created. No cookies, so no banner."],
  ["user", "Ok. And a share image for the post?"],
  ["ai", "Add app/opengraph-image.tsx that renders the composer with three pills: Apple, Rivian, NVIDIA. 1200 by 630, the same font as the app."],
  ["user", "Looks great on X. Let's write the post copy."],
  ["ai", "Lead with the moment, not the stack: \"Type a company, get a live pill.\" Then one line on how it works, then the link. Keep the video under 20 seconds and caption it, most people watch muted.\n\nDraft:\n\n\"Type a company, get a live pill. Rivian, Rolls-Royce, anything listed. Built on ui-sdk with live data from Exa.\"\n\nThen the video, then the link in a reply rather than the first post. Posts with links in the first line get shown to fewer people. And reply to the first few comments quickly; the first hour decides most of the reach."],
  ["user", "Posted."],
  ["ai", "Good luck! Keep an eye on the function logs for the first hour; a spike in 5xx usually shows up there before anyone tells you."],
  ["user", "Fine. Now the post went out and traffic spiked. Lookups fail."],
  ["ai", "Let's see the error. Run:\n\n```\nvercel logs stock-chat-acme --since 30m\n```"],
  ["user", "Error: 402 NO_MORE_CREDITS from api.exa.ai"],
  ["ai", "The free credits ran out. Two things to do: top up, and make the app degrade gracefully. For the top-up, open the integration's settings: https://vercel.com/acme/~/integrations/exa. Add a payment method first, then Add funds. $3 buys about 430 searches at $7 per 1,000.\n\nFor the record, the error looks like this in the function logs, and it's worth alerting on rather than finding out from a tweet:\n\n```\nError: 402 NO_MORE_CREDITS\n    at exa (app/lib/exa.ts:41:11)\n    at lookUpCompany (app/lib/exa.ts:88:20)\n```\n\nA simple log drain rule on 402 from api.exa.ai would have told us an hour earlier."],
  ["user", "I don't see a top up button."],
  ["ai", "It's under Manage Funds, but it stays disabled until a card is linked. The grey $0 box is your current balance, not an input."],
  ["user", "Ok found it. Meanwhile, can the app keep working?"],
  ["ai", "Yes. Three changes:\n\n1. Keep a saved list of about 50 well-known companies in app/lib/saved-companies.ts and fall back to it when Exa fails.\n2. Show sample news for built-in companies with a note: Sample data while live news is paused.\n3. Move the cache from use cache to unstable_cache so results survive deploys."],
  ["user", "Why didn't the cache help in the first place?"],
  ["ai", "Because use cache keeps entries in one instance's memory, keyed by the build ID. Every deploy clears it, and a new instance starts empty. unstable_cache writes to Vercel's shared data cache, which survives both.\n\nPut differently:\n\n1. use cache: fast, in memory, per instance, cleared on every deploy. Great for things that are cheap to recompute.\n2. unstable_cache: stored in Vercel's data cache, shared by every instance, kept across deploys. Right for anything that costs money to fetch.\n\nWe shipped four deploys during the launch, and each one emptied the cache, so every company got looked up again. That's most of where the credits went."],
  ["user", "Do it."],
  ["ai", "Done in three commits. To verify after credits return:\n\n```\ncurl -s https://stock-chat-acme.vercel.app/api/company?q=Rivian\ncurl -s https://stock-chat-acme.vercel.app/api/company?q=Rivian -o /dev/null -w '%{time_total}'\n```\n\nThe second call should come back in under 50 ms, from the cache."],
  ["user", "Credits are back. Second call: 31 ms."],
  ["ai", "The cache works. You're spending 0 searches on repeat names now. I'd leave auto-recharge off and set a reminder to check the balance on the 1st of each month."],
  ["user", "What was the command to pull env vars again?"],
  ["ai", "vercel env pull .env.local. It's near the top of this thread, too. If you ever rotate the key, run it again and restart npm run dev."],
  ["user", "And the cache durations we agreed on?"],
  ["ai", "7 days for company lookups and 12 hours for news. They're the two constants in app/lib/exa.ts."],
  ["user", "The post is doing well. People are asking if they can use it on their own data."],
  ["ai", "Good problem to have. Before promising anything, it's worth separating what people actually mean:\n\n1. Use the component in their own app. That's the realistic one: the composer is mostly ui-sdk's TokenInput plus our matcher, so we can extract it.\n2. Point it at their own list of entities, like customers or products instead of companies. That's a config change if the matcher takes a list.\n3. Use our hosted version with their data. That's a product, with auth and billing, and I'd say no for now.\n\nI'd reply with 1 and 2, and keep 3 for later if there's real demand."],
  ["user", "Let's do 1 and 2. How would the matcher take its own list?"],
  ["ai", "Make the matcher a function of the entities instead of importing COMPANIES directly:\n\n```\ntype Entity = { id: string; name: string; aliases?: string[]; ticker?: string }\n\nexport function createMatcher(entities: Entity[]) {\n  const index = buildIndex(entities)\n  return (text: string) => findMatches(index, text)\n}\n```\n\nThe composer then gets the matcher as a prop. The live lookup becomes optional: pass a resolve function if you have one, leave it out if your list is complete.\n\nThe tests in app/lib/companies.test.ts mostly carry over; they just build a matcher from the current list first."],
  ["user", "Someone reported the pills don't work in Firefox."],
  ["ai", "That's the CSS Custom Highlight API. Firefox only shipped it recently and still has gaps: ranges that cross element boundaries don't paint. Topics highlight fine in Firefox because they're one word; the company sweep animation spans the pill and fails.\n\nThe fix is a fallback: check CSS.highlights, and if it's missing or the range crosses nodes, wrap the text in a span instead. It's about 20 lines in use-topic-highlights.ts. I'd also add Firefox to the e2e run so this doesn't regress."],
  ["user", "Ok. Next, a few people asked about accessibility. Is it usable with a screen reader?"],
  ["ai", "Mostly, because ui-sdk does the heavy lifting: the token input announces pills as they're created, the trigger menu is a proper listbox, and the panel tabs are real tabs. Three gaps I found with VoiceOver:\n\n1. The live lookup is silent. While a name is being checked, nothing is announced, so a screen reader user doesn't know why the word changed style. An announce('Checking Rivian') fixes it.\n2. The brand colours on some pills fail contrast in dark mode. Volvo's navy on the dark surface is about 2.1:1. We already lift the colour; it needs another 15%.\n3. The compare table has no caption, so it's announced as 'table, 4 rows' with no context.\n\nAll three are small. I'd fix them before the next post, since accessibility people will check."],
  ["user", "Fixed all three. Can you review the PR?"],
  ["ai", "Looks good overall. Comments:\n\n1. announce() is called on every keystroke while the lookup is pending, so VoiceOver queues a dozen 'Checking Rivian'. Call it once when the lookup starts.\n2. The contrast fix uses a fixed lift of 45%. Some light brands now get too light on dark backgrounds. Lift based on the brand's own lightness instead: color-mix in oklab against white, with a percentage that depends on the L value.\n3. The caption reads 'Compare'. Make it say what's compared: 'Apple and NVIDIA, next report consensus'.\n\nApprove after those."],
  ["user", "Merged. Now performance: the page feels slow on first load on mobile."],
  ["ai", "I ran it on a mid-range Android profile. Largest Contentful Paint is 2.8 s, and almost all of it is JavaScript: 410 KB of client code before the composer is interactive. The biggest pieces:\n\n1. The company logos, inlined as SVG in the bundle: 120 KB. Move them to static files and load them lazily per pill.\n2. The compare table and its sample data, loaded even if nobody types two companies: 60 KB. Load it on demand.\n3. Two copies of the date library, from different dependencies. Dedupe or drop one.\n\nWith those three, it should land around 180 KB and an LCP under 1.5 s."],
  ["user", "Logos moved, compare is lazy, dates deduped. What now?"],
  ["ai", "Measure again with the same profile so we compare like for like:\n\n```\nnpx lighthouse https://stock-chat-acme.vercel.app --preset=perf --form-factor=mobile --throttling-method=simulate\n```\n\nThen check Speed Insights in a day or two for real-user numbers. Lab numbers on a fast machine flatter you; the field data is what visitors actually get."],
  ["user", "LCP 1.3 s in the lab. Speed Insights says 1.6 s at p75."],
  ["ai", "That's a good result. The remaining gap between lab and field is mostly network: people on slow connections fetching the font. If you want to close it, preload only the weights you use (400 and 500), and use font-display: swap so text shows immediately.\n\nI wouldn't go further than that. Below 2 s at p75 is in the green, and the next gains cost more than they're worth for a demo."],
  ["user", "Agreed. Let's talk about the next demo. I want something for long AI threads."],
  ["ai", "Interesting area. What specifically goes wrong in long threads for you?"],
  ["user", "I lose things. There's always one important command or decision from two days ago and I scroll for ages to find it."],
  ["ai", "That's the core of it: the thread is append-only and the useful bits are buried in the middle. A few directions:\n\n1. Let people keep pieces: select text, save it as a note, jump back to where it was said.\n2. A map of the thread: one mark per turn, so you can see the shape of the conversation and jump around.\n3. Search that ranks what you kept above everything else.\n\nI'd build 1 and 2 together. Notes without a way to find them in context are just copy and paste."],
  ["user", "Let's do it. What should we build it with?"],
  ["ai", "ui-sdk again, and lean on it more than last time. It has most of the hard parts:\n\n1. createReorder for a notes list you can sort with the pointer and the keyboard, with announcements.\n2. bindDrag, bindDragPreview and createAutoScroll for dragging a selection into the notes.\n3. createRovingFocus and createPreview for the turn rail, so hovering previews a turn and the arrow keys work.\n4. Popover, Tooltip, Resizable and Command for the rest.\n\nWhat's left to write by hand is the text-selection mapping, which no library does for you."],
  ["user", "What about storing the notes?"],
  ["ai", "Start with localStorage through ui-sdk's createLocalStorage. It's per browser, which is fine for a demo, and it survives reloads.\n\nIf people want notes across devices later, move them next to the thread on the server. Store each note as the message id plus character offsets, not the text alone, so we can always find the exact spot again even if the message is edited."],
  ["user", "Makes sense. And the rail, should it be proportional to message length?"],
  ["ai", "No, one mark per turn, evenly spaced. Proportional looks accurate but it isn't useful: one long code answer takes half the rail and twenty short turns get squashed into a sliver. Evenly spaced turns match how people remember a conversation, as a sequence of questions, not as a scroll distance.\n\nT3 Code does it this way too, with a small magnifier on hover so neighbouring turns spread out under the pointer."],
  ["user", "One more thing: colours per note?"],
  ["ai", "Yes. Six colours, assigned in order, used in three places: the highlight in the thread, the swatch on the note, and the mark on the rail. That's what makes the rail useful: you see an amber mark near the top and you know that's your deploy command.\n\nKeep them muted. Vercel's palette works: amber, pink, green, blue, purple, orange, with fills at about 15% opacity so text stays readable on both themes."],
  ["user", "Ok, I'll start on it tomorrow. What was the Exa command again?"],
  ["ai", "vercel integration add exa, then vercel env pull .env.local. It's near the top of this thread, which is a nice test case for the notes feature."],
  ["user", "Before I switch to the notes demo: can you give me a recap of where the stock-chat demo ended up? I want something I can paste into the launch retro."],
  ["ai", "Here's the week in one place.\n\nThe short version: the launch worked, the free Exa credits ran out on day one, and the fixes made the app cheaper and more resilient than it was before the post. Nothing is blocking the next demo.\n\nThe one thing I'd still do is set a spend limit on the Exa integration. The balance is topped up, but auto-recharge is off, so the next spike would pause live lookups again rather than cost money. That's the right default for a demo; just make it a decision rather than a surprise."],
  ["user", "What did it cost us in the end, and how does it look now?"],
  ["ai", "Less than a coffee. The only paid searches were on launch day, before the cache fix, and the free tier covers a normal month now.\n\nThe caches did most of the work. Repeat names cost nothing, negative answers are cached for a day, and nothing is lost on deploy anymore."],
  ["user", "And performance? I want a before and after."],
  ["ai", "Client JavaScript went from 410 KB to 182 KB before the composer is interactive. Almost all of the saving came from three things that didn't need to load up front: the logos, the compare table and a duplicate date library.\n\nOn a mid-range phone the page is now interactive at about 1.1 s and the largest paint lands at 1.3 s. The font is the slowest remaining piece, and it no longer blocks text from showing."],
  ["user", "Last thing: what will the notes demo touch in the repo, and how do I run it?"],
  ["ai", "It lives next to the highlight input as its own route, so nothing in the existing demo changes. Everything new is in one route group, with its own root layout, styles and fonts.\n\nThe tests are the part I'd keep running while you build: they drive the real page in a browser, so they catch things like the rail measuring from the wrong element, which unit tests wouldn't."],
]

const WIDGETS: Record<string, Placed[]> = {
  "Here's the week in one place.": [
    { after: -1, widget: { type: "thinking", seconds: 5, text: "A retro wants the sequence of events, the cost, and what's still open. The timeline covers the first, the credits meter shows the one scare, and the open item is the spend limit." } },
    {
      after: 0,
      widget: {
        type: "timeline",
        label: "Launch week",
        events: [
          { title: "Shipped to production", time: "Mon 10:20", dateTime: "2026-11-23T10:20", text: "Live lookups through Exa, 7-day and 12-hour caches." },
          { title: "Posted the demo", time: "Tue 18:05", dateTime: "2026-11-24T18:05", text: "The post took off within the hour." },
          { title: "Exa credits ran out", time: "Tue 21:40", dateTime: "2026-11-24T21:40", text: "402 NO_MORE_CREDITS; live lookups paused." },
          { title: "Fallback and shared cache", time: "Wed 15:10", dateTime: "2026-11-25T15:10", text: "Saved companies while paused, results kept across deploys." },
          { title: "Accessibility and performance fixes", time: "Fri 12:30", dateTime: "2026-11-27T12:30", text: "Announcements, contrast, caption; 410 KB down to 182 KB." },
        ],
      },
    },
    { after: 1, widget: { type: "meter", label: "Exa searches this month", value: 1000, max: 1000, unit: "free searches", note: "Used up on launch day. Topped up since; auto-recharge is off." } },
  ],
  "Less than a coffee.": [
    {
      after: 0,
      widget: {
        type: "table",
        caption: "Exa searches a month at 200 visitors a day",
        columns: ["Setup", "Lookups", "News", "Cost"],
        numeric: [1, 2, 3],
        rows: [
          ["No cache", "1,200", "1,200", "$16.80"],
          ["7-day and 12-hour cache", "180", "110", "Free"],
          ["Launch day spike, cached", "1,100", "900", "$7.00"],
        ],
      },
    },
    {
      after: 1,
      widget: {
        type: "table",
        caption: "Two caches in Next 16",
        columns: ["", "use cache", "unstable_cache"],
        rows: [
          ["Stored in", "The instance's memory", "Vercel's data cache"],
          ["Shared across instances", "No", "Yes"],
          ["Survives a deploy", "No", "Yes"],
          ["Use it for", "Cheap work", "Anything that costs money"],
        ],
      },
    },
  ],
  "Client JavaScript went from 410 KB to 182 KB": [
    { after: -1, widget: { type: "thinking", seconds: 4, text: "Compare like for like: same throttled phone profile, before and after. Show where the bytes went, then the load order now." } },
    {
      after: 0,
      widget: {
        type: "bars",
        label: "Client JavaScript before the composer is interactive, before the fixes",
        unit: "KB",
        items: [
          { label: "App code", value: 182 },
          { label: "Company logos", value: 120 },
          { label: "Compare table", value: 60 },
          { label: "Date libraries", value: 48 },
        ],
      },
    },
    {
      after: 1,
      widget: {
        type: "waterfall",
        label: "Page load on a mid-range phone, after the fixes",
        mark: { time: 1300, label: "LCP" },
        items: [
          { value: "html", label: "Document", start: 0, duration: 180 },
          { value: "css", label: "Styles", start: 190, duration: 120 },
          { value: "font", label: "Font", start: 200, duration: 480 },
          { value: "js", label: "App JavaScript", start: 200, duration: 620 },
          { value: "hydrate", label: "Hydration", start: 820, duration: 300 },
          { value: "logos", label: "Logos", start: 1120, duration: 260 },
        ],
      },
    },
  ],
  "It lives next to the highlight input as its own route": [
    {
      after: 0,
      widget: {
        type: "files",
        label: "Files the notes demo adds",
        files: [
          {
            name: "app",
            children: [
              {
                name: "(thread-notes)",
                children: [
                  { name: "layout.tsx", note: "new" },
                  { name: "globals.css", note: "new" },
                  { name: "notes", children: [{ name: "page.tsx", note: "new" }] },
                  { name: "_components", children: [{ name: "thread-notes.tsx", note: "new" }, { name: "notes-list.ts", note: "new" }, { name: "turn-rail.tsx", note: "new" }] },
                ],
              },
            ],
          },
          { name: "e2e", children: [{ name: "thread-notes.e2e.ts", note: "new" }] },
          { name: "README.md", note: "edited" },
        ],
      },
    },
    {
      after: 1,
      widget: {
        type: "tabs",
        label: "Run it",
        tabs: [
          { label: "Develop", code: true, text: "npm install\nnpm run dev\n# open http://localhost:3000/notes" },
          { label: "Test", code: true, text: "npm test\nnpm run test:e2e" },
          { label: "Deploy", code: true, text: "git push origin main\n# Vercel deploys main to production" },
        ],
      },
    },
  ],
}

export const THREAD: Message[] = RAW.map(([role, text], i) => ({
  id: `m${i + 1}`,
  role,
  widgets: Object.entries(WIDGETS).find(([start]) => text.startsWith(start))?.[1] ?? [],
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
