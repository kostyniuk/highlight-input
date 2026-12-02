# ui-sdk demos

Interaction demos built with [ui-sdk](https://www.npmjs.com/package/@ui-sdk/react) and Next.js. Each demo is its own route with its own root layout, in a route group under `app/`.

| Route | Demo | Code |
|---|---|---|
| `/` | Highlight input | `app/(highlight-input)`, `app/components`, `app/lib`, `app/api` |
| `/notes` | Thread notes | `app/(thread-notes)` |
| `/translate` | On-device translation | `app/(translate)` |

## Highlight input

A chat input that recognises companies, topics and commands as you type. 27 companies are built in, with their tickers (`$NVDA` or `NVDA`), and any other listed company is found live through [Exa](https://exa.ai). Every company's panel shows real news from the past month; only the Compare table uses sample numbers.

- Company names turn into brand-coloured pills as you finish typing them. Press Escape or Cmd+Z right after to turn one back into text, or click a pill to change the match.
- A name the built-in list doesn't know (say Rivian or Rolls-Royce) is checked with Exa when you pause. It gets a soft highlight while it's checked, and becomes a pill if it's a publicly traded company.
- Topics such as "pricing" or "guidance" get a highlight and underline.
- Type `/` for commands such as `/compare`.
- A context panel opens for each company with its latest news from Exa and suggested questions. With two or three listed companies, a Compare tab lines up sample consensus numbers.

Built with ui-sdk (TokenInput, TriggerMenu, Popover, Tabs, Toolbar), the CSS Custom Highlight API and Exa.

Without `EXA_API_KEY`, or when Exa is out of credits, names come from a saved list of about 50 well-known listed companies and panels show sample data, labelled as such. Anything Exa already answered is still served from the cache.

## Thread notes

Keep what matters in a long AI chat. Select any part of the thread, even across paragraphs, code blocks and messages, and drag it into Notes, click Save note, or press N. Each note gets its own colour, keeps its highlight in the thread, and takes you back to where it was said when you click it.

- **Notes panel:** drag a note by its handle to reorder it. On the keyboard, Space on the handle picks it up, arrows move it and Space drops it. Enter opens a note, Delete removes it. J and K step through notes in thread order.
- **Turn rail:** one line per turn down the left edge. Hover, or press and slide, to preview a turn; release or press Enter to jump there. Turns with notes show in their note's colour.
- **Search:** Cmd+K searches notes first, then every line of the thread.

Built from ui-sdk components (Popover, Resizable, Tooltip, Dialog, Command) and core behaviours:

- `createReorder` in a notes-list primitive, with a separate drag handle as ui-sdk recommends for items that hold buttons. Its open, move and remove actions are exposed to agents.
- `createPreview` in a turn-rail primitive.
- `bindDrag`, `bindDragPreview` and `createAutoScroll` for dragging a selection.
- `createLocalStorage`, `announce` and `matchesShortcut`.

Notes are kept in the browser's local storage.

## On-device translation

Type or paste text in any language: Chrome's built-in LanguageDetector names it as you type, and its Translator translates it, all in the browser. The page shows whether you're online and counts its own network requests, so you can turn Wi-Fi off and watch it keep working. It has no analytics script, so the count stays at zero.

- Needs desktop Chrome 138 or later. Other browsers get a notice.
- A language pair that isn't installed yet shows a Download button, since Chrome only downloads a model after a click.
- Built with ui-sdk's Textarea, Select, Meter (detection confidence) and Progress (model downloads).

## Run

```sh
npm install
vercel env pull   # EXA_API_KEY for the highlight input, from the Exa integration on Vercel
npm run dev
```

Open http://localhost:3000 for the highlight input and http://localhost:3000/notes for Thread notes. `npm test` runs the highlight input's matcher and data tests. `npm run test:e2e` builds the app and runs the Playwright end-to-end tests for Thread notes (`e2e/`).
