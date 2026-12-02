"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible"
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from "@ui-sdk/react/meter"
import { Progress, ProgressIndicator, ProgressTrack } from "@ui-sdk/react/progress"
import { Select, SelectContent, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@ui-sdk/react/select"
import { Textarea } from "@ui-sdk/react/textarea"
import { ThemeSwitch } from "../../_shared/theme"
import {
  createDetector,
  detectorAvailability,
  isSupported,
  translate,
  translatorAvailability,
  translatorFor,
  type Availability,
  type Detection,
} from "./on-device"
import { SAMPLES, TARGETS } from "./samples"

const names = new Intl.DisplayNames(["en"], { type: "language" })
const nameOf = (lang: string) => names.of(lang) ?? lang

// Short text is unreliable: wait for three words, or four characters in scripts without spaces.
const longEnough = (text: string) =>
  text.split(/\s+/).filter(Boolean).length >= 3 || (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)?.length ?? 0) >= 4

type Output = { text: string; status: "idle" | "translating" | "done" | "same" | "download" | "downloading" | "unavailable"; progress: number }

export function TranslateDemo() {
  // null on the server and while hydrating, then whether this browser has the APIs.
  const supported = useSyncExternalStore(noSubscribe, isSupported, () => null)
  const [detectorState, setDetectorState] = useState<Availability | "downloading" | null>(null)
  const [detectorProgress, setDetectorProgress] = useState(0)
  const detector = useRef<ReturnType<typeof createDetector> | null>(null)
  const [text, setText] = useState("")
  const [detection, setDetection] = useState<Detection | null>(null)
  // The two likeliest languages, each keeping its row, so you can watch one drain as the other fills.
  const [bars, setBars] = useState<Detection[]>([])
  // What the detector actually returned, for the "under the hood" panel.
  const [raw, setRaw] = useState<Detection[]>([])
  const [target, setTarget] = useState("en")
  const [out, setOut] = useState<Output>({ text: "", status: "idle", progress: 0 })
  const [models, setModels] = useState(0)
  const network = useNetwork()

  useEffect(() => {
    if (!supported) return
    detectorAvailability().then((a) => {
      if (a === "available") detector.current = createDetector()
      setDetectorState(a)
    })
  }, [supported])

  const trimmed = text.trim()

  useEffect(() => {
    const d = detector.current
    if (!d || !trimmed) return
    const ac = new AbortController()
    d.then((det) => det.detect(trimmed, { signal: ac.signal }))
      .then((results) => {
        const top = results[0]
        // Keep the last sure language through a half-typed word that briefly lowers every score, so
        // the bars and the translation don't blink out mid-sentence. Only too-short text clears it.
        const sure = top && top.detectedLanguage !== "und" && top.confidence >= 0.5
        if (!longEnough(trimmed)) setDetection(null)
        else if (sure) setDetection(top)
        const found = results.filter((r) => r.detectedLanguage !== "und")
        setBars((rows) => keepRows(rows, found))
        setRaw(results.filter((r) => r.confidence >= 0.01).slice(0, 4))
      })
      .catch(() => {})
    return () => ac.abort()
  }, [trimmed, detectorState])

  const source = trimmed ? detection?.detectedLanguage : undefined
  const idle = !trimmed || !source
  const same = !idle && source === target
  // The last translation stays up until the next one starts streaming, so the text doesn't blink.
  const live = Boolean(trimmed) && raw.length > 0
  const shown: Output = idle ? { text: "", status: "idle", progress: 0 } : same ? { text: trimmed, status: "same", progress: 0 } : out

  // One translation at a time, always of the latest text. While you type, each one finishes and
  // the next picks up the newest text, so the output keeps up instead of waiting for a pause.
  const queue = useRef<{ running: boolean; next: { text: string; confident: boolean; sourceLanguage: string; targetLanguage: string } | null }>({ running: false, next: null })
  const rechecked = useRef(new Set<string>())

  useEffect(() => {
    if (!trimmed || !source || source === target) return
    const q = queue.current
    q.next = { text: trimmed, confident: (detection?.confidence ?? 0) >= 0.8, sourceLanguage: source, targetLanguage: target }
    if (q.running) return
    q.running = true
    void (async () => {
      while (q.next) {
        const { text: input, confident, ...pair } = q.next
        q.next = null
        try {
          const a = await translatorAvailability(pair)
          if (a === "unavailable") {
            if (confident) setOut({ text: "", status: "unavailable", progress: 0 })
            continue
          }
          if (a !== "available") {
            // A pair that isn't installed needs a click to download. Creating it here could wait forever
            // offline, so only offer the download, and only once detection is sure of the language.
            if (confident) setOut((o) => ({ ...o, status: "download" }))
            // Just after Chrome starts it can report an installed model as downloadable; look once more.
            const key = `${pair.sourceLanguage}>${pair.targetLanguage}`
            if (!rechecked.current.has(key)) {
              rechecked.current.add(key)
              setTimeout(() => setModels((n) => n + 1), 1000)
            }
            continue
          }
          const translator = await translatorFor(pair)
          await translate(translator, input, (t) => setOut({ text: t, status: "translating", progress: 0 }))
          if (!q.next) setOut((o) => ({ ...o, status: "done" }))
        } catch {
          // The model went away mid-translation; the next change retries.
        }
      }
      q.running = false
    })()
  }, [trimmed, source, target, models, detection?.confidence])

  const downloadDetector = () => {
    setDetectorState("downloading")
    const d = createDetector(setDetectorProgress)
    detector.current = d
    d.then(
      () => setDetectorState("available"),
      () => setDetectorState("downloadable")
    )
  }

  const downloadPair = () => {
    if (!source) return
    setOut((o) => ({ ...o, status: "downloading", progress: 0 }))
    translatorFor({ sourceLanguage: source, targetLanguage: target }, (loaded) => setOut((o) => ({ ...o, status: "downloading", progress: loaded }))).then(
      () => setModels((n) => n + 1),
      () => setOut((o) => ({ ...o, status: "download" }))
    )
  }

  return (
    <div className="page">
      <header className="bar">
        <h1>Translate</h1>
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

      <main className="panes">
        <section className="pane" aria-label="Source">
          <div className="pane-head">
            {detection && trimmed ? (
              <div className="bars" aria-label="Detected language">
                {bars.map((b) => (
                  <Meter key={b.detectedLanguage} className="lang-bar" data-lead={b.detectedLanguage === detection.detectedLanguage ? "" : undefined} value={Math.round(b.confidence * 100)} max={100} format={(v) => `${v}%`}>
                    <MeterLabel className="lang-bar-name">{nameOf(b.detectedLanguage)}</MeterLabel>
                    <MeterTrack className="lang-bar-track">
                      <MeterIndicator className="lang-bar-fill" />
                    </MeterTrack>
                    <MeterValue className="lang-bar-value" />
                  </Meter>
                ))}
              </div>
            ) : (
              <span className="det-wait">{detectorState === "available" && trimmed ? "Detecting…" : "Detect language"}</span>
            )}
          </div>
          <Textarea
            autoResize
            className="input"
            aria-label="Text to translate"
            placeholder="Type or paste text in any language"
            value={text}
            onValueChange={(v) => setText(v)}
            spellCheck={false}
          />
          {(detectorState === "downloadable" || detectorState === "downloading") && (
            <div className="model">
              {detectorState === "downloading" ? (
                <ModelProgress label="Downloading language detection" value={detectorProgress} />
              ) : (
                <button type="button" className="btn" onClick={downloadDetector}>
                  Download language detection
                </button>
              )}
            </div>
          )}
          <div className="samples">
            <span className="samples-label">Try</span>
            {SAMPLES.map((s) => (
              <button key={s.lang} type="button" className="sample" lang={s.lang} onClick={() => setText(s.text)}>
                {s.label}
              </button>
            ))}
          </div>
        </section>

        <section className="pane" aria-label="Translation">
          <div className="pane-head">
            <Select value={target} onValueChange={(v) => v && setTarget(v)}>
              <SelectLabel className="sr-only">Translate to</SelectLabel>
              <SelectTrigger className="target">
                <SelectValue />
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </SelectTrigger>
              <SelectContent className="menu" sideOffset={6}>
                {TARGETS.map((t) => (
                  <SelectItem key={t} value={t} className="menu-item">
                    {nameOf(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {source && source !== target && shown.text && (
            <p className="route">
              Translating from{" "}
              <b key={source} className="route-from">
                {nameOf(source)}
              </b>{" "}
              → {nameOf(target)}
            </p>
          )}
          <output key={source} className="result" aria-live="polite" data-status={shown.status} lang={shown.status === "same" ? source : target}>
            {shown.text || <span className="placeholder">Translation</span>}
          </output>
          <div className="model">
            {shown.status === "same" && <span className="hint">Already in {nameOf(target)}</span>}
            {shown.status === "unavailable" && source && (
              <span className="hint">
                {nameOf(source)} to {nameOf(target)} isn&apos;t available on this device
              </span>
            )}
            {shown.status === "download" && source && (
              <button type="button" className="btn" onClick={downloadPair}>
                Download {nameOf(source)} to {nameOf(target)}
              </button>
            )}
            {shown.status === "downloading" && source && <ModelProgress label={`Downloading ${nameOf(source)} to ${nameOf(target)}`} value={shown.progress} />}
          </div>
        </section>
      </main>

      <Collapsible defaultOpen className="hood">
        <CollapsibleTrigger className="hood-trigger">
          Under the hood
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </CollapsibleTrigger>
        <CollapsiblePanel className="hood-panel">
          <div className="hood-split">
            <section className="hood-pane" aria-label="Code">
              <div className="hood-head">detect.js</div>
              <pre className="code">
                <span className="c-key">const</span> results = <span className="c-key">await</span> detector.<span className="c-fn">detect</span>(text){"\n"}
                <span className="c-key">for</span> (<span className="c-key">const</span> {"{"} detectedLanguage, confidence {"}"} <span className="c-key">of</span> results){"\n"}
                {"  "}<span className="c-key">if</span> (confidence &gt;= 0.01){"\n"}
                {"    "}console.<span className="c-fn">log</span>(<span className="c-str">`${"{"}detectedLanguage{"}"}: ${"{"}confidence.<span className="c-fn">toFixed</span>(4){"}"}`</span>)
              </pre>
            </section>
            <section className="hood-pane" aria-label="Console">
              <div className="hood-head">
                console
                <span className="hood-live" data-on={live ? "" : undefined}>
                  <span className="dot" aria-hidden="true" />
                  {live ? "live" : "idle"}
                </span>
              </div>
              <pre className="code">
                {live ? (
                  raw.map((r) => (
                    <span key={r.detectedLanguage} className="c-out">
                      <span className="c-lang">{r.detectedLanguage}</span>: {r.confidence.toFixed(4)}
                      {"\n"}
                    </span>
                  ))
                ) : (
                  <span className="c-comment">{"// results appear here as you type"}</span>
                )}
              </pre>
            </section>
          </div>
        </CollapsiblePanel>
      </Collapsible>

      <p className="foot">Detection and translation run in the browser, with Chrome&apos;s built-in LanguageDetector and Translator APIs. The text never leaves this device.</p>
    </div>
  )
}

/** Keeps each language in the row it started in; a newcomer to the top two takes the weaker row. */
function keepRows(rows: Detection[], found: Detection[]): Detection[] {
  const confidence = (lang: string) => found.find((f) => f.detectedLanguage === lang)?.confidence ?? 0
  let langs = rows.map((r) => r.detectedLanguage)
  for (const c of found.slice(0, 2)) {
    if (langs.includes(c.detectedLanguage)) continue
    if (langs.length < 2) langs.push(c.detectedLanguage)
    else {
      const weaker = confidence(langs[0]) <= confidence(langs[1]) ? langs[0] : langs[1]
      langs = langs.map((l) => (l === weaker ? c.detectedLanguage : l))
    }
  }
  return langs.map((lang) => ({ detectedLanguage: lang, confidence: confidence(lang) }))
}

function ModelProgress({ label, value }: { label: string; value: number }) {
  return (
    <Progress className="dl" value={Math.round(value * 100)} max={100} aria-label={label}>
      <span className="dl-label">{label}</span>
      <ProgressTrack className="dl-track">
        <ProgressIndicator className="dl-fill" />
      </ProgressTrack>
    </Progress>
  )
}

const noSubscribe = () => () => {}

/**
 * Whether the browser is online, and how many requests the page has made since it finished
 * loading. The page's own files and its icon load before that, so they don't count.
 */
export function useNetwork() {
  const [online, setOnline] = useState(true)
  const [requests, setRequests] = useState(0)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    update()
    addEventListener("online", update)
    addEventListener("offline", update)
    let since = Infinity
    const settle = () => setTimeout(() => (since = performance.now()), 500)
    if (document.readyState === "complete") settle()
    else addEventListener("load", settle, { once: true })
    const observer = new PerformanceObserver((list) => {
      const after = list.getEntries().filter((e) => e.startTime >= since).length
      if (after) setRequests((n) => n + after)
    })
    observer.observe({ type: "resource" })
    return () => {
      removeEventListener("online", update)
      removeEventListener("offline", update)
      observer.disconnect()
    }
  }, [])
  return { online, requests }
}
