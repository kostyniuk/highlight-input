# Highlight input

A chat input that recognises companies, topics and commands as you type. UI only: company detection runs on a local list of 26 companies and their tickers (`$NVDA` or `NVDA`), and the context panel shows sample data.

- Company names turn into brand-coloured pills as you finish typing them. Press Escape or Cmd+Z right after to turn one back into text, or click a pill to change the match.
- Topics such as "pricing" or "guidance" get a highlight and underline.
- Type `/` for commands such as `/compare`.
- A context panel opens with each company's latest event, consensus and a key slide, plus suggested questions.

Built with Next.js, [ui-sdk](https://www.npmjs.com/package/@ui-sdk/react) (TokenInput, TriggerMenu, Popover, Tabs, Toolbar) and the CSS Custom Highlight API.

## Run

```sh
npm install
npm run dev
```

`npm test` runs the matcher and data tests.
