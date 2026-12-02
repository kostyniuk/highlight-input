"use client"

import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Input } from "@ui-sdk/react/input"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover"
import { Textarea } from "@ui-sdk/react/textarea"
import { ThemeSwitch } from "../../_shared/theme"
import { createDetector, detectorAvailability, isSupported, translatorAvailability, translatorFor, type Detector } from "./on-device"
import { findIssues, parse, translateCarefully, translatePlainly, type Block, type Issue, type Span } from "./pipeline"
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

const KEEP = ["星野精密", "Hoshino", "Nordvik Logistik", "Transportes Albarrán", "Lucía Ferrer"]

type Result = {
  plain: { lang: string; confidence: number; blocks: Block[]; issues: Issue[] }
  careful: { blocks: Block[]; issues: Issue[] }
}
// The show after Translate: the plain result and its issues, then the source X-rayed (languages,
// then masks), then the careful result block by block.
type Phase = "idle" | "plain" | "tags" | "mask" | "fill" | "done"

export function CompareDemo() {
  const supported = useSyncExternalStore(noSubscribe, isSupported, () => null)
  const detector = useRef<Promise<Detector> | null>(null)
  const [ready, setReady] = useState(false)
  const [text, setText] = useState(MIXED_SAMPLE)
  const [editing, setEditing] = useState(false)
  const [keep, setKeep] = useState(KEEP)
  const [draft, setDraft] = useState("")
  const [result, setResult] = useState<Result | null>(null)
  const [phase, setPhase] = useState<Phase>("idle")
  const [issuesShown, setIssuesShown] = useState(0)
  const [blocksShown, setBlocksShown] = useState(0)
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

  const compute = async (names: string[]): Promise<Result | null> => {
    const d = detector.current
    if (!d || !input) return null
    const det = await d
    const detect = (t: string) => det.detect(t)
    const translate = async (t: string, from: string) => {
      const pair = { sourceLanguage: from, targetLanguage: TARGET }
      // A pair without a model stays as written here; the main demo offers the download.
      if ((await translatorAvailability(pair)) !== "available") return t
      return (await translatorFor(pair)).translate(t)
    }
    const opts = { names, target: TARGET, detect, translate }
    const [plain, careful] = await Promise.all([translatePlainly(input, opts), translateCarefully(input, opts)])
    const [p, c] = await Promise.all([findIssues(input, plain.blocks, opts), findIssues(input, careful, opts)])
    return { plain: { ...plain, blocks: p.blocks, issues: p.issues }, careful: { blocks: c.blocks, issues: c.issues } }
  }

  const play = async () => {
    const id = ++run.current
    setEditing(false)
    const r = await compute(keep)
    if (!r || id !== run.current) return
    const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
    const still = () => id === run.current
    setResult(r)
    setIssuesShown(0)
    setBlocksShown(0)
    setPhase("plain")
    for (let i = 1; i <= r.plain.issues.length; i++) {
      await wait(i === 1 ? 700 : 380)
      if (!still()) return
      setIssuesShown(i)
    }
    await wait(700)
    if (!still()) return
    setPhase("tags")
    await wait(1100)
    if (!still()) return
    setPhase("mask")
    await wait(1500)
    if (!still()) return
    setPhase("fill")
    for (let i = 1; i <= r.careful.blocks.length; i++) {
      setBlocksShown(i)
      await wait(260)
      if (!still()) return
    }
    setPhase("done")
  }

  // After the first run, changing what to keep shows its effect right away.
  const rerun = async (names: string[]) => {
    setKeep(names)
    if (phase !== "done") return
    const id = ++run.current
    const r = await compute(names)
    if (!r || id !== run.current) return
    setResult(r)
    setIssuesShown(r.plain.issues.length)
    setBlocksShown(r.careful.blocks.length)
  }

  const addName = () => {
    const n = draft.trim()
    if (n && !keep.includes(n)) void rerun([...keep, n])
    setDraft("")
  }

  const source = parse(text)
  const showPlain = phase !== "idle" && result
  const careful = result?.careful.blocks ?? []
  const modelView = phase === "tags" ? "tags" : phase === "mask" || phase === "fill" || phase === "done" ? "mask" : null

  return (
    <div className="page page-grid">
      <header className="bar">
        <h1>Translate mixed text</h1>
        <div className="status" aria-label="Network">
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

      {/* Two pipelines side by side: each column is what the model is given, then what comes back. */}
      <main className="grid4">
        <section className="pane pane-in" aria-label="Original">
          <div className="result-head">
            <span className="result-title">Original</span>
            <span className="result-sub">sent as is, in one call</span>
            <span className="head-actions">
              <Popover>
                <PopoverTrigger className="link-btn">Keep as is · {keep.length}</PopoverTrigger>
                <PopoverContent className="keep-pop" side="bottom" align="end" sideOffset={8}>
                  <PopoverTitle className="keep-head">Names to keep as is</PopoverTitle>
                  <ul className="keep-list" aria-label="Names kept as is">
                    {keep.map((n) => (
                      <li key={n} className="keep-chip">
                        {n}
                        <button type="button" aria-label={`Stop keeping ${n}`} onClick={() => void rerun(keep.filter((k) => k !== n))}>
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
                    <Input className="keep-input" aria-label="Add a name to keep" placeholder="Add a company, product or person" value={draft} onValueChange={(v) => setDraft(v)} />
                  </form>
                </PopoverContent>
              </Popover>
              <button type="button" className="link-btn" onClick={() => setEditing((e) => !e)}>
                {editing ? "Done" : "Edit"}
              </button>
              <button type="button" className="btn btn-primary" disabled={!ready || !input} onClick={() => void play()}>
                Translate to English
              </button>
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

        <section className="pane pane-in" aria-label="What the model gets">
          <div className="result-head">
            <span className="result-title">What the model gets</span>
            <span className="result-sub">{modelView ? `${source.length} blocks, each in its own language` : "split, detected, masked"}</span>
            <span className="key" aria-hidden="true">
              <span className="slot" data-slot-kind="N">N</span>name
              <span className="slot" data-slot-kind="U">U</span>URL
              <span className="slot" data-slot-kind="L">L</span>link
              <span className="locked">
                <Lock />
              </span>
              English
            </span>
          </div>
          <div className="doc">{modelView ? <ModelDoc source={source} careful={careful} masked={modelView === "mask"} /> : <span className="placeholder">Waiting for Translate</span>}</div>
        </section>

        <section className="pane pane-out" aria-label="Plain Translator API">
          <div className="result-head">
            <code className="result-code">translator.translate(text)</code>
            <span className="result-sub">→ English</span>
            <IssueCount n={showPlain ? issuesShown : null} />
          </div>
          <div className="doc">
            {showPlain ? (
              <>
                <p className="doc-note">
                  The detector picked {nameOf(result.plain.lang)} ({Math.round(result.plain.confidence * 100)}%) for all of it.
                </p>
                <Doc blocks={result.plain.blocks} issuesShown={issuesShown} />
              </>
            ) : (
              <span className="placeholder">English translation</span>
            )}
          </div>
          {showPlain && issuesShown > 0 && (
            <ol className="issues" aria-label="Issues">
              {result.plain.issues.slice(0, issuesShown).map((i) => (
                <li key={i.n}>
                  <span className="issue-n">{i.n}</span>
                  {i.text}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="pane pane-out" aria-label="With segmenting and masking">
          <div className="result-head">
            <span className="result-code">+ segment · detect · mask</span>
            <span className="result-sub">→ English</span>
            <IssueCount n={phase === "done" ? (result?.careful.issues.length ?? 0) : null} />
          </div>
          <div className="doc">{phase === "fill" || phase === "done" ? <Doc blocks={careful.slice(0, blocksShown)} /> : <span className="placeholder">English translation</span>}</div>
        </section>
      </main>
    </div>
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

/** The source as the model is given it: one block at a time with its language, then names, links, URLs and email addresses masked and English locked. */
function ModelDoc({ source, careful, masked }: { source: Block[]; careful: Block[]; masked: boolean }) {
  return source.map((b, i) => {
    const c = careful[i]
    const Tag = b.kind === "heading" ? "h3" : b.kind === "button" ? "div" : "p"
    const plainText = b.spans.map((s) => s.text).join("")
    const body = !masked ? (
      plainText
    ) : c?.masked === undefined ? (
      <span className="locked">
        <Lock />
        {plainText}
      </span>
    ) : (
      c.masked.split(/(\[[UNL]\d+\])/).map((part, j) => {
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
      <Tag key={i} className={`doc-block model-block${b.kind === "item" ? " model-item" : ""}`} style={{ animationDelay: masked ? undefined : `${i * 90}ms` }}>
        {c?.lang && <span className="lang-tag">{c.lang}</span>}
        {body}
      </Tag>
    )
  })
}

const noSubscribe = () => () => {}
