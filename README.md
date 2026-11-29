# Highlight input

A chat input that recognises companies, topics and commands as you type. 26 companies are built in, with their tickers (`$NVDA` or `NVDA`) and sample data. Any other listed company is found live through [Exa](https://exa.ai), with real recent news.

- Company names turn into brand-coloured pills as you finish typing them. Press Escape or Cmd+Z right after to turn one back into text, or click a pill to change the match.
- A name the built-in list doesn't know (say Rivian or Rolls-Royce) is checked with Exa when you pause. It gets a soft highlight while it's checked, and becomes a pill if it's a publicly traded company.
- Topics such as "pricing" or "guidance" get a highlight and underline.
- Type `/` for commands such as `/compare`.
- A context panel opens for each company: sample earnings data for the built-in ones, the past month's news for companies found live, plus suggested questions.

Built with Next.js, [ui-sdk](https://www.npmjs.com/package/@ui-sdk/react) (TokenInput, TriggerMenu, Popover, Tabs, Toolbar), the CSS Custom Highlight API and Exa.

## Run

```sh
npm install
vercel env pull   # EXA_API_KEY, from the Exa integration on Vercel
npm run dev
```

Without `EXA_API_KEY` the live lookup is off and everything else works. `npm test` runs the matcher and data tests.
