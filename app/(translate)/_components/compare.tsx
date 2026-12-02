"use client"

import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Input } from "@ui-sdk/react/input"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover"
import { Textarea } from "@ui-sdk/react/textarea"
import { ThemeSwitch } from "../../_shared/theme"
import { createDetector, detectorAvailability, isSupported, translatorAvailability, translatorFor, type Detector } from "./on-device"
import { findIssues, parse, prepare, translatePlainly, translatePrepared, type Block, type Issue, type Prepared, type Span } from "./pipeline"
import { useNetwork } from "./translate"

const TARGET = "en"
const names = new Intl.DisplayNames(["en"], { type: "language" })
const nameOf = (lang: string) => names.of(lang) ?? lang

// Written for this demo; the companies and people are made up.
export const MIXED_SAMPLE = `# 星野精密からの出荷のお知らせ

田中さん、来週の部品は星野精密の新しい倉庫から出荷します。到着は水曜日の午前中の予定です。追跡は https://example.com/track/8812 からどうぞ。

梱包はいつもどおり木箱で、各箱にHOSHINOのラベルを貼ります。数量が違う場合は、受け取りの際にお知らせください。ご不明な点があれば、いつでもご連絡ください。

Hej! Från och med 3 mars skickar Nordvik Logistik alla paket från lagret i Malmö. Frågor går till order@nordvik.example.

- Pedido 4471: enviado por Transportes Albarrán
- Contacto: [Lucía Ferrer](https://example.com/team/lucia)

The invoice is attached as usual.

[Ver pedido](https://example.com/orders/4471)`

const PROTECTED = ["星野精密", "Hoshino", "Nordvik Logistik", "Transportes Albarrán", "Lucía Ferrer"]

type Plain = { lang: string; confidence: number; blocks: Block[]; issues: Issue[] }
type Final = { blocks: Block[]; issues: Issue[] }
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

// Three steps, each with its own button: translate as is, split & protect, translate the blocks.
export function CompareDemo() {
  const supported = useSyncExternalStore(noSubscribe, isSupported, () => null)
  // `?video` hides Run all, so the recording shows only the three step buttons.
  const video = useSyncExternalStore(noSubscribe, () => location.search.includes("video"), () => false)
  const detector = useRef<Promise<Detector> | null>(null)
  const [ready, setReady] = useState(false)
  const [text, setText] = useState(MIXED_SAMPLE)
  const [editing, setEditing] = useState(false)
  const [protect, setProtect] = useState(PROTECTED)
  const [draft, setDraft] = useState("")
  const [plain, setPlain] = useState<Plain | null>(null)
  const [issuesShown, setIssuesShown] = useState(0)
  const [prepared, setPrepared] = useState<Prepared[] | null>(null)
  const [rowsShown, setRowsShown] = useState(0)
  const [final, setFinal] = useState<Final | null>(null)
  const [blocksShown, setBlocksShown] = useState(0)
  const [busy, setBusy] = useState<"plain" | "split" | "blocks" | null>(null)
  const network = useNetwork()
  const run = useRef(0)

  useEffect(() => {
    if (!supported) return
    detectorAvailability().then((a) => {
      if (a !== "available") return
      detector.current = createDetector()
      setReady(true)
    })
  }, [supported])

  const input = text.trim()

  const tools = async (names: string[]) => {
    const det = await detector.current!
    const translate = async (t: string, from: string) => {
      const pair = { sourceLanguage: from, targetLanguage: TARGET }
      // A pair without a model stays as written here; the main demo offers the download.
      if ((await translatorAvailability(pair)) !== "available") return t
      return (await translatorFor(pair)).translate(t)
    }
    return { names, target: TARGET, detect: (t: string) => det.detect(t), translate }
  }

  const translatePlain = async (animate = true) => {
    const id = run.current
    setBusy("plain")
    const opts = await tools(protect)
    const p = await translatePlainly(input, opts)
    const checked = await findIssues(input, p.blocks, opts)
    if (id !== run.current) return
    setPlain({ ...p, blocks: checked.blocks, issues: checked.issues })
    setBusy(null)
    if (!animate) return setIssuesShown(checked.issues.length)
    setIssuesShown(0)
    for (let i = 1; i <= checked.issues.length; i++) {
      await wait(i === 1 ? 600 : 360)
      if (id !== run.current) return
      setIssuesShown(i)
    }
  }

  const splitAndProtect = async (names = protect, animate = true) => {
    const id = run.current
    setBusy("split")
    const p = await prepare(input, await tools(names))
    if (id !== run.current) return
    setPrepared(p)
    setBusy(null)
    if (animate)
      for (let i = 1; i <= p.length; i++) {
        setRowsShown(i)
        await wait(120)
        if (id !== run.current) return
      }
    setRowsShown(p.length)
    return p
  }

  const translateBlocks = async (from = prepared, names = protect, animate = true) => {
    if (!from) return
    const id = run.current
    setBusy("blocks")
    const opts = await tools(names)
    const blocks = await translatePrepared(from, opts)
    const checked = await findIssues(input, blocks, opts)
    if (id !== run.current) return
    setBusy(null)
    if (!animate) {
      setFinal(checked)
      return setBlocksShown(checked.blocks.length)
    }
    setBlocksShown(0)
    setFinal(checked)
    for (let i = 1; i <= checked.blocks.length; i++) {
      await wait(300)
      if (id !== run.current) return
      setBlocksShown(i)
    }
  }

  const reset = () => {
    run.current++
    setPlain(null)
    setPrepared(null)
    setFinal(null)
    setIssuesShown(0)
    setRowsShown(0)
    setBlocksShown(0)
    setBusy(null)
  }

  const runAll = async () => {
    reset()
    await translatePlain()
    await wait(500)
    const p = await splitAndProtect()
    await wait(500)
    if (p) await translateBlocks(p)
  }

  // Changing the protected names redoes whatever has already run, without the show.
  const changeProtected = async (names: string[]) => {
    setProtect(names)
    run.current++
    if (plain) await translatePlain(false)
    if (!prepared) return
    const p = await prepare(input, await tools(names))
    setPrepared(p)
    setRowsShown(p.length)
    if (final) await translateBlocks(p, names, false)
  }

  const addName = () => {
    const n = draft.trim()
    if (n && !protect.includes(n)) void changeProtected([...protect, n])
    setDraft("")
  }

  const source = parse(text)
  const ran = !!(plain || prepared || final)
  const filling = final !== null && blocksShown < final.blocks.length
  const canRun = ready && !!input && !editing

  return (
    <div className="page page-grid">
      <header className="bar">
        <h1>Translate mixed text</h1>
        <div className="status" aria-label="Network">
          {!video && (
            <button type="button" className="link-btn run-all" disabled={!canRun || busy !== null} onClick={() => void runAll()}>
              Run all ▸
            </button>
          )}
          <span className="chip" data-online={network.online ? "" : undefined}>
            <span className="dot" aria-hidden="true" />
            {network.online ? "Online" : "Offline"}
          </span>
          <span className="chip">
            <span className="num">{network.requests}</span> network {network.requests === 1 ? "request" : "requests"}
          </span>
        </div>
        <ThemeSwitch className="theme-switch" />
      </header>

      {supported === false && <p className="notice">This demo needs Chrome 138 or later on desktop, which has the Translator and LanguageDetector APIs built in.</p>}

      <main className="grid4">
        <section className="pane pane-in" aria-label="Original text">
          <div className="result-head">
            <Step n={1}>Original text</Step>
            <span className="head-actions">
              <Popover>
                <PopoverTrigger className="link-btn">Protected names · {protect.length}</PopoverTrigger>
                <PopoverContent className="keep-pop" side="bottom" align="end" sideOffset={8}>
                  <PopoverTitle className="keep-head">Never translated</PopoverTitle>
                  <ul className="keep-list" aria-label="Protected names">
                    {protect.map((n) => (
                      <li key={n} className="keep-chip">
                        {n}
                        <button type="button" aria-label={`Stop protecting ${n}`} onClick={() => void changeProtected(protect.filter((k) => k !== n))}>
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      addName()
                    }}
                  >
                    <Input className="keep-input" aria-label="Add a protected name" placeholder="Add a company, product or person" value={draft} onValueChange={(v) => setDraft(v)} />
                  </form>
                </PopoverContent>
              </Popover>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  if (!editing) reset()
                  setEditing((e) => !e)
                }}
              >
                {editing ? "Done" : "Edit"}
              </button>
              {ran && (
                <button type="button" className="link-btn" onClick={reset}>
                  Reset
                </button>
              )}
            </span>
          </div>
          {editing ? (
            <Textarea className="source-input" aria-label="Text to translate" value={text} onValueChange={(v) => setText(v)} spellCheck={false} />
          ) : (
            <div className="doc">
              <Doc blocks={source} />
            </div>
          )}
        </section>

        <section className="pane pane-out" aria-label="Default API result">
          <div className="result-head">
            <Step n={2}>Default API result</Step>
            {plain ? (
              <IssueCount n={issuesShown} />
            ) : (
              <button type="button" className="btn btn-primary step-btn" disabled={!canRun || busy !== null} onClick={() => void translatePlain()}>
                Translate
              </button>
            )}
          </div>
          <div className="doc">
            {plain ? (
              <>
                <p className="doc-note">
                  <code>translator.translate(text)</code> on the whole text. The detector picked {nameOf(plain.lang)} ({Math.round(plain.confidence * 100)}%) for all of it.
                </p>
                <Doc blocks={plain.blocks} issuesShown={issuesShown} />
              </>
            ) : (
              <span className="placeholder">
                Runs <code>translator.translate(text)</code> on the whole text.
              </span>
            )}
          </div>
          {plain && issuesShown > 0 && (
            <ol className="issues" aria-label="Issues">
              {plain.issues.slice(0, issuesShown).map((i) => (
                <li key={i.n}>
                  <span className="issue-n">{i.n}</span>
                  {i.text}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="pane pane-in" aria-label="Blocks, names and links protected">
          <div className="result-head">
            <Step n={3}>Blocks, names &amp; links protected</Step>
            {prepared ? (
              <span className="key" aria-hidden="true">
                <span className="slot" data-slot-kind="N">N</span>name
                <span className="slot" data-slot-kind="U">U</span>URL
                <span className="slot" data-slot-kind="L">L</span>link
                <span className="locked">
                  <Lock />
                </span>
                English
              </span>
            ) : (
              <button type="button" className={`btn step-btn${plain ? " btn-primary" : ""}`} disabled={!canRun || busy !== null} onClick={() => void splitAndProtect()}>
                Split &amp; protect
              </button>
            )}
          </div>
          <div className="doc">
            {prepared ? (
              <ModelDoc prepared={prepared.slice(0, rowsShown)} active={filling ? blocksShown : -1} />
            ) : (
              <span className="placeholder">Splits the text into blocks, detects each one&apos;s language and masks names, links, URLs and email addresses.</span>
            )}
          </div>
        </section>

        <section className="pane pane-out" aria-label="Final result">
          <div className="result-head">
            <Step n={4}>Final result</Step>
            {final && !filling ? (
              <IssueCount n={final.issues.length} />
            ) : (
              !final && (
                <button type="button" className="btn btn-primary step-btn" disabled={!prepared || rowsShown < prepared.length || busy !== null} title={prepared ? undefined : "Split first"} onClick={() => void translateBlocks()}>
                  Translate blocks
                </button>
              )
            )}
          </div>
          <div className="doc">
            {final ? (
              <Doc blocks={final.blocks.slice(0, blocksShown)} />
            ) : (
              <span className="placeholder">{prepared ? "Translates each block from its own language, then puts the protected parts back." : "Split first, then translate each block from its own language."}</span>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <span className="step">
      <span className="step-n">{n}</span>
      {children}
    </span>
  )
}

function IssueCount({ n }: { n: number | null }) {
  if (n === null) return null
  return (
    <span className="issue-count" data-ok={n === 0 ? "" : undefined} key={n}>
      {n === 0 ? "No issues" : `${n} ${n === 1 ? "issue" : "issues"}`}
    </span>
  )
}

function Doc({ blocks, tags, issuesShown = Infinity }: { blocks: Block[]; tags?: boolean; issuesShown?: number }) {
  const groups: { block: Block; i: number }[][] = []
  blocks.forEach((block, i) => {
    const last = groups.at(-1)
    if (block.kind === "item" && last?.[0].block.kind === "item") last.push({ block, i })
    else groups.push([{ block, i }])
  })
  const tag = (b: Block) => tags && b.lang && <span className="lang-tag">{b.lang}</span>
  return groups.map((g) => {
    if (g[0].block.kind === "item")
      return (
        <ul key={g[0].i}>
          {g.map(({ block, i }) => (
            <li key={i} className="doc-block">
              {tag(block)}
              <Spans spans={block.spans} issuesShown={issuesShown} />
            </li>
          ))}
        </ul>
      )
    const { block, i } = g[0]
    const Tag = block.kind === "heading" ? "h3" : block.kind === "button" ? "div" : "p"
    return (
      <Tag key={i} className={`doc-block${block.kind === "button" ? " doc-button" : ""}`}>
        {tag(block)}
        <Spans spans={block.spans} issuesShown={issuesShown} />
      </Tag>
    )
  })
}

function Spans({ spans, issuesShown }: { spans: Span[]; issuesShown: number }) {
  return spans.map((s, i) => {
    let node: React.ReactNode = s.href ? (
      <a href={s.href} target="_blank" rel="noreferrer">
        {s.text}
      </a>
    ) : (
      s.text
    )
    if (s.kept) node = <mark data-kept={s.kept === "email" ? "url" : s.kept}>{node}</mark>
    if (s.issue && s.issue <= issuesShown)
      node = (
        <span className="flag">
          {node}
          <sup className="issue-n">{s.issue}</sup>
        </span>
      )
    return <Fragment key={i}>{node}</Fragment>
  })
}

function Lock() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  )
}

/** The text as the model is given it: one row per block with its language, names, links, URLs and email addresses masked, English locked. */
function ModelDoc({ prepared, active }: { prepared: Prepared[]; active: number }) {
  return prepared.map(({ block, lang, masked }, i) => {
    const Tag = block.kind === "heading" ? "h3" : block.kind === "button" ? "div" : "p"
    const body = !masked ? (
      <span className="locked">
        <Lock />
        {block.spans.map((s) => s.text).join("")}
      </span>
    ) : (
      masked.text.split(/(\[[UNL]\d+\])/).map((part, j) => {
        const m = /^\[([UNL])\d+\]$/.exec(part)
        return m ? (
          <span key={j} className="slot" data-slot-kind={m[1]}>
            {part.slice(1, -1)}
          </span>
        ) : (
          <Fragment key={j}>{part}</Fragment>
        )
      })
    )
    return (
      <Tag key={i} className={`doc-block model-block${block.kind === "item" ? " model-item" : ""}`} data-active={i === active ? "" : undefined}>
        <span className="lang-tag">{lang}</span>
        {body}
      </Tag>
    )
  })
}

const noSubscribe = () => () => {}
