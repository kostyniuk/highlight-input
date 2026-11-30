# Highlight input

A chat input that recognises companies, topics and commands as you type. 27 companies are built in, with their tickers (`$NVDA` or `NVDA`), and any other listed company is found live through [Exa](https://exa.ai). Every company's panel shows real news from the past month; only the Compare table uses sample numbers.

- Company names turn into brand-coloured pills as you finish typing them. Press Escape or Cmd+Z right after to turn one back into text, or click a pill to change the match.
- A name the built-in list doesn't know (say Rivian or Rolls-Royce) is checked with Exa when you pause. It gets a soft highlight while it's checked, and becomes a pill if it's a publicly traded company.
- Topics such as "pricing" or "guidance" get a highlight and underline.
- Type `/` for commands such as `/compare`.
- A context panel opens for each company with its latest news from Exa and suggested questions. With two or three listed companies, a Compare tab lines up sample consensus numbers.

Built with Next.js, [ui-sdk](https://www.npmjs.com/package/@ui-sdk/react) (TokenInput, TriggerMenu, Popover, Tabs, Toolbar), the CSS Custom Highlight API and Exa.

## Run

```sh
npm install
vercel env pull   # EXA_API_KEY, from the Exa integration on Vercel
npm run dev
```

Without `EXA_API_KEY`, or when Exa is out of credits, names come from a saved list of about 50 well-known listed companies and panels show sample data, labelled as such. Anything Exa already answered is still served from the cache. `npm test` runs the matcher and data tests.
