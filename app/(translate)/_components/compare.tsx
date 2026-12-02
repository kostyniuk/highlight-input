"use client"

import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Input } from "@ui-sdk/react/input"
import { Textarea } from "@ui-sdk/react/textarea"
import { ThemeSwitch } from "../../_shared/theme"
import { createDetector, detectorAvailability, isSupported, translatorAvailability, translatorFor, type Detector } from "./on-device"
import { translateCarefully, translatePlainly, type Block, type Span } from "./pipeline"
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

type Plain = Awaited<ReturnType<typeof translatePlainly>>

export function CompareDemo() {
  const supported = useSyncExternalStore(noSubscribe, isSupported, () => null)
  const detector = useRef<Promise<Detector> | null>(null)
  const [ready, setReady] = useState(false)
  const [text, setText] = useState("")
  const [keep, setKeep] = useState(KEEP)
  const [draft, setDraft] = useState("")
  const [plain, setPlain] = useState<Plain | null>(null)
  const [careful, setCareful] = useState<Block[] | null>(null)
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

  useEffect(() => {
    const d = detector.current
    if (!ready || !d || !input) return
    const id = ++run.current
    const timer = setTimeout(async () => {
      const det = await d
      const detect = (t: string) => det.detect(t)
      const translate = async (t: string, from: string) => {
        const pair = { sourceLanguage: from, targetLanguage: TARGET }
        // A pair without a model stays as written here; the main demo offers the download.
        if ((await translatorAvailability(pair)) !== "available") return t
        return (await translatorFor(pair)).translate(t)
      }
      const [p, c] = await Promise.all([translatePlainly(input, { target: TARGET, detect, translate }), translateCarefully(input, { names: keep, target: TARGET, detect, translate })])
      if (id !== run.current) return
      setPlain(p)
      setCareful(c)
    }, 150)
    return () => clearTimeout(timer)
  }, [ready, input, keep])

  const addName = () => {
    const n = draft.trim()
    if (n && !keep.includes(n)) setKeep([...keep, n])
    setDraft("")
  }

  return (
    <div className="page page-wide">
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

      <section className="source">
        <Textarea
          className="source-input"
          aria-label="Text to translate"
          placeholder="Paste text that mixes languages, names and links"
          value={text}
          onValueChange={(v) => setText(v)}
          spellCheck={false}
        />
        <div className="keep">
          <div className="keep-head">
            <span>Keep as is</span>
            <button type="button" className="link-btn" onClick={() => setText(MIXED_SAMPLE)}>
              Use sample
            </button>
          </div>
          <ul className="keep-list" aria-label="Names kept as is">
            {keep.map((n) => (
              <li key={n} className="keep-chip">
                {n}
                <button type="button" aria-label={`Stop keeping ${n}`} onClick={() => setKeep(keep.filter((k) => k !== n))}>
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
        </div>
      </section>

      <main className="compare">
        <section className="result-pane" aria-label="Plain Translator API">
          <div className="result-head">
            <span className="result-title">Translator API</span>
            <span className="result-sub">{input && plain ? `one call, from ${nameOf(plain.lang)} (${Math.round(plain.confidence * 100)}%)` : "translate(text)"}</span>
          </div>
          <div className="doc">{input && plain ? <Doc blocks={plain.blocks} /> : <span className="placeholder">Translation</span>}</div>
        </section>
        <section className="result-pane" aria-label="With segmenting and masking">
          <div className="result-head">
            <span className="result-title">+ segmenting &amp; masking</span>
            <span className="legend" aria-hidden="true">
              <span data-kept="name">names</span>
              <span data-kept="link">links</span>
              <span data-kept="url">URLs</span>
              <span data-kept="english">English</span>
            </span>
          </div>
          <div className="doc">{input && careful ? <Doc blocks={careful} tags /> : <span className="placeholder">Translation</span>}</div>
        </section>
      </main>

      <p className="foot">Both run in the browser on Chrome&apos;s built-in LanguageDetector and Translator. The right side splits the text into blocks, picks each block&apos;s language, leaves English alone and masks names, links, URLs and email addresses before translating.</p>
    </div>
  )
}

function Doc({ blocks, tags }: { blocks: Block[]; tags?: boolean }) {
  const groups: Block[][] = []
  for (const b of blocks) {
    const last = groups.at(-1)
    if (b.kind === "item" && last?.[0].kind === "item") last.push(b)
    else groups.push([b])
  }
  return groups.map((g, i) => {
    const tag = (b: Block) => tags && b.lang && <span className="lang-tag">{b.lang}</span>
    if (g[0].kind === "item")
      return (
        <ul key={i}>
          {g.map((b, j) => (
            <li key={j}>
              {tag(b)}
              <Spans spans={b.spans} />
            </li>
          ))}
        </ul>
      )
    const b = g[0]
    const Tag = b.kind === "heading" ? "h3" : b.kind === "button" ? "div" : "p"
    return (
      <Tag key={i} className={b.kind === "button" ? "doc-button" : undefined}>
        {tag(b)}
        <Spans spans={b.spans} />
      </Tag>
    )
  })
}

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((s, i) => {
    const content = s.href ? (
      <a href={s.href} target="_blank" rel="noreferrer">
        {s.text}
      </a>
    ) : (
      s.text
    )
    return s.kept ? (
      <mark key={i} data-kept={s.kept === "email" ? "url" : s.kept}>
        {content}
      </mark>
    ) : (
      <Fragment key={i}>{content}</Fragment>
    )
  })
}

const noSubscribe = () => () => {}
