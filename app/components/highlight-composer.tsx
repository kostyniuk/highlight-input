"use client"

import { Button } from "@ui-sdk/react/button"
import { createPopoverController, Popover, PopoverContent, PopoverDescription, PopoverTitle } from "@ui-sdk/react/popover"
import { Toolbar, ToolbarButton } from "@ui-sdk/react/toolbar"
import {
  createTokenInputController,
  type Token,
  TokenInput,
  TokenInputEditor,
  TokenInputToken,
  type TokenInputValue,
  type TokenInputValueChangeDetails,
} from "@ui-sdk/react/token-input"
import {
  TriggerMenu,
  TriggerMenuContent,
  TriggerMenuEmpty,
  TriggerMenuItem,
  TriggerMenuItemIcon,
  TriggerMenuList,
} from "@ui-sdk/react/trigger-menu"
import * as React from "react"
import { COMPANIES, type Company, findCompanies, findTopics, getCompany, lookupCompany } from "../lib/companies"
import { CONTEXTS, contextFor, type PromptPart } from "../lib/context"
import { candidates, checked, checkName, lookupsPaused } from "../lib/live"
import { brandProps, CompanyLogo } from "./company-pill"
import { COMPARE, ContextPanel } from "./context-panel"
import { useTopicHighlights } from "./use-topic-highlights"

export type SentContext = { companyIds: string[]; topics: string[] }

type Props = {
  // `commit` closes the panel; call it in the same update that shows the message so the two can morph.
  onSend?: (value: TokenInputValue, context: SentContext, commit: () => void) => void
  started?: boolean
}

type CardPayload = { tokenId: string; companyId: string }


const companyIds = (value: TokenInputValue) =>
  new Set(value.flatMap((s) => (typeof s !== "string" && s.type === "company" ? [s.value] : [])))

export const COMMANDS = [
  { value: "compare", hint: "Compare companies side by side", icon: "M8 3v18M16 3v18M3 8h5M16 16h5" },
  { value: "summarize", hint: "Summarize the latest event", icon: "M4 6h16M4 12h10M4 18h7" },
  { value: "consensus", hint: "Next report vs. consensus", icon: "M4 19V9M10 19V5M16 19v-7M22 19H2" },
  { value: "mentions", hint: "Where a topic was mentioned", icon: "M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" },
]

// Live examples use companies Exa finds while you type: Anthropic is plain text until Exa checks it.
const EXAMPLES: { label: string; prompt: PromptPart[]; live: boolean }[] = [
  { label: "How is Anthropic doing since the IPO?", prompt: ["How is Anthropic doing since the IPO?"], live: true },
  { label: "What has Vercel shipped lately?", prompt: ["What has ", { company: "vercel" }, " shipped lately?"], live: true },
  { label: "/compare Netflix vs Spotify on margins", prompt: [{ command: "compare" }, " ", { company: "netflix" }, " vs ", { company: "spotify" }, " on margins"], live: false },
]

const commandOf = (value: TokenInputValue) =>
  value.find((s): s is Token => typeof s !== "string" && s.type === "command")?.value

const OPEN_DELAY_MS = 350
const CLOSE_GRACE_MS = 600

const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches

// Opens a moment after the first company is detected and lingers briefly after the last one goes,
// so a quick undo never flashes the panel and swapping one company for another doesn't close it.
function usePanelCompanies(ids: string[]) {
  const [shown, setShown] = React.useState<string[]>([])
  const open = React.useRef(false)
  const key = ids.join(",")
  React.useEffect(() => {
    const next = key ? key.split(",") : []
    const delay = next.length ? (open.current ? 0 : OPEN_DELAY_MS) : CLOSE_GRACE_MS
    const timer = setTimeout(() => {
      open.current = next.length > 0
      setShown(next)
    }, delay)
    return () => clearTimeout(timer)
  }, [key])
  const close = React.useCallback(() => {
    open.current = false
    setShown([])
  }, [])
  return [shown, close] as const
}

type Hit = { company: Company; label: string; start: number; end: number }

const IDLE_MS = 600
// What may follow a finished name: a space or punctuation, but not "&" or "/", which continue H&M or shadcn/ui.
const NAME_END = /^[^\p{L}\p{N}&/]{1,2}$/u
const ESCAPE_WINDOW_MS = 2500

// Position of segment `index` in the editor's offsets, where a pill counts as one character.
const offsetOf = (value: TokenInputValue, index: number) =>
  value.slice(0, index).reduce((n, s) => n + (typeof s === "string" ? s.length : 1), 0)

const valueLength = (value: TokenInputValue) => offsetOf(value, value.length)

export function HighlightComposer({ onSend, started }: Props) {
  const [prompt] = React.useState(createTokenInputController)
  const [value, setValue] = React.useState<TokenInputValue>([])
  const fieldRef = React.useRef<HTMLDivElement>(null)
  // Mentions the user turned back into text, as company id → how many of its first mentions to leave
  // alone. Counting mentions, not companies, lets the same name typed again later become a pill.
  const dismissed = React.useRef(new Map<string, number>())
  // The pill made last; `atEnd` when it was the last thing in the text, so nothing follows it yet.
  const lastConversion = React.useRef<{ id: string; escapable: boolean; atEnd: boolean } | null>(null)
  const escapeTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const tokenCount = React.useRef(0)
  const idleTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  // Ready to type on desktop. Not on touch screens, where focus would open the keyboard over the page.
  React.useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return
    const frame = requestAnimationFrame(() => prompt.focus())
    return () => cancelAnimationFrame(frame)
  }, [prompt])

  // Names being checked with Exa right now, shown with a soft highlight.
  const [checking, setChecking] = React.useState<string[]>([])
  const [paused, setPaused] = React.useState(false)
  const underlines = useTopicHighlights(fieldRef, value, checking)

  const detected = [...companyIds(value)].map((id) => getCompany(id)!)
  const empty = !value.some((s) => typeof s !== "string" || s.trim())

  const text = value.map((s) => (typeof s === "string" ? s : " ")).join("")
  const topicMatches = findTopics(text)
  const topics = new Set(topicMatches.map((m) => m.item.toLowerCase()))
  const latestTopic = topicMatches.at(-1)?.item.toLowerCase()

  const [panelIds, closePanel] = usePanelCompanies(detected.map((c) => c.id))
  const panelCompanies = panelIds.map((id) => getCompany(id)!).filter(Boolean)
  const [picked, setPicked] = React.useState<string | null>(null)
  const command = commandOf(value)
  const wantsCompare = command === "compare" || /\b(compare|vs\.?|versus)\b/i.test(text)
  const listedCount = detected.filter((c) => CONTEXTS[c.id]?.kind === "listed").length
  const fallback = wantsCompare && listedCount >= 2 ? COMPARE : (panelIds.at(-1) ?? "")
  const active = picked && (picked === COMPARE || panelIds.includes(picked)) ? picked : fallback

  const [popover] = React.useState(() => createPopoverController<CardPayload>())
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const flip = React.useRef({ top: null as number | null, open: false, skip: false })
  const panelOpen = panelCompanies.length > 0

  // FLIP: the composer jumps between the centre and the top when the panel opens or closes; animate that jump.
  React.useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const top = el.offsetTop
    const state = flip.current
    if (state.top !== null && state.open !== panelOpen && !state.skip && !prefersReducedMotion()) {
      const dy = state.top - top
      if (Math.abs(dy) > 2) {
        el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
          duration: panelOpen ? 700 : 500,
          easing: "cubic-bezier(0.65, 0, 0.35, 1)",
        })
      }
    }
    flip.current = { top, open: panelOpen, skip: false }
  })

  React.useEffect(
    () => () => {
      clearTimeout(idleTimer.current)
      clearTimeout(escapeTimer.current)
    },
    []
  )

  function scan(current: TokenInputValue): Hit[] {
    const skip = skipper()
    const hits: Hit[] = []
    let offset = 0
    for (const segment of current) {
      if (typeof segment !== "string") {
        offset += 1
        continue
      }
      for (const m of findCompanies(segment)) {
        if (skip(m.item.id)) continue
        hits.push({ company: m.item, label: segment.slice(m.start, m.end), start: offset + m.start, end: offset + m.end })
      }
      offset += segment.length
    }
    return hits
  }

  // True for the first mentions of a company the user dismissed; call once per mention, in order.
  function skipper() {
    const seen = new Map<string, number>()
    return (id: string) => {
      const n = (seen.get(id) ?? 0) + 1
      seen.set(id, n)
      return n <= (dismissed.current.get(id) ?? 0)
    }
  }

  function withCompanyTokens(current: TokenInputValue): TokenInputValue {
    const skip = skipper()
    return current.flatMap((segment) => {
      if (typeof segment !== "string") return [segment]
      const parts: TokenInputValue = []
      let cursor = 0
      for (const m of findCompanies(segment)) {
        if (skip(m.item.id)) continue
        const hit = { company: m.item, label: segment.slice(m.start, m.end), start: m.start, end: m.end }
        parts.push(segment.slice(cursor, m.start), tokenFor(hit, true))
        cursor = m.end
      }
      parts.push(segment.slice(cursor))
      return parts.filter((p) => p !== "")
    })
  }

  function tokenFor(hit: Hit, ready: boolean): Token {
    return {
      id: `company-${hit.company.id}-${tokenCount.current++}`,
      type: "company",
      value: hit.company.id,
      label: hit.label,
      data: { ready },
    }
  }

  function resolveLater(token: Token, company: Company, atEnd = false) {
    const conversion = { id: token.id!, escapable: true, atEnd }
    lastConversion.current = conversion
    clearTimeout(escapeTimer.current)
    escapeTimer.current = setTimeout(() => (conversion.escapable = false), ESCAPE_WINDOW_MS)
    lookupCompany(company).then(() => prompt.updateToken(token.id!, { data: { ready: true } }))
  }

  // One insert from the first name to the end of the text: the editor leaves the caret after what it
  // inserted, which is the end, and the whole conversion is a single undo step.
  function convertToEnd(hits: Hit[]) {
    if (!hits.length) return
    const current = prompt.getValue()
    const start = hits[0].start
    const pending: { token: Token; company: Company }[] = []
    const content: TokenInputValue = []
    let offset = 0
    for (const segment of current) {
      const length = typeof segment === "string" ? segment.length : 1
      const segmentEnd = offset + length
      if (segmentEnd > start) {
        if (typeof segment !== "string") content.push(segment)
        else {
          let cursor = Math.max(start - offset, 0)
          for (const hit of hits) {
            if (hit.start < offset || hit.end > segmentEnd) continue
            content.push(segment.slice(cursor, hit.start - offset))
            const token = tokenFor(hit, false)
            content.push(token)
            pending.push({ token, company: hit.company })
            cursor = hit.end - offset
          }
          content.push(segment.slice(cursor))
        }
      }
      offset = segmentEnd
    }
    prompt.insert(content.filter((c) => c !== ""), { at: { start, end: offset }, reason: "imperative" })
    const endsText = hits.at(-1)!.end === offset
    pending.forEach(({ token, company }, i) => resolveLater(token, company, endsText && i === pending.length - 1))
  }

  function caretAtEnd() {
    const selection = prompt.editor.selection()
    const length = valueLength(prompt.getValue())
    return !!selection && selection.start === selection.end && selection.end === length
  }

  // Each insert leaves the caret after its token; put it back once the editor has applied them.
  function detectAtCaret() {
    const editor = prompt.editor
    const selection = editor.selection()
    if (editor.composing() || !selection || selection.start !== selection.end) return
    const caret = selection.start
    const current = prompt.getValue()

    let offset = 0
    let previous: Token | undefined
    for (const segment of current) {
      if (typeof segment !== "string") {
        offset += 1
        previous = segment
        continue
      }
      const segmentStart = offset
      offset += segment.length
      if (caret <= segmentStart || caret > offset) {
        previous = undefined
        continue
      }

      const before = segment.slice(0, caret - segmentStart)
      const pill = previous?.type === "company" ? previous : undefined
      // Letters straight after a pill: the name was converted mid-word (a pause in "Apple…ton"), so
      // turn it back into text and let the word continue.
      if (pill && /^[\p{L}\p{N}]+$/u.test(before)) {
        prompt.insert([pill.label + before], { at: { start: segmentStart - 1, end: caret }, reason: "imperative" })
        return
      }
      // A pill followed by the rest of a longer name ("Volvo" + " Cars"): grow the pill.
      if (pill) {
        const longer = findCompanies(pill.label + before)[0]
        const tail = (pill.label + before).slice(longer?.end ?? 0)
        if (longer?.start === 0 && longer.end > pill.label.length && longer.item.id === pill.value && NAME_END.test(tail)) {
          const token = tokenFor({ company: longer.item, label: (pill.label + before).slice(0, longer.end), start: 0, end: 0 }, true)
          prompt.insert([token, tail], { at: { start: segmentStart - 1, end: caret }, reason: "imperative" })
          return
        }
      }
      const match = findCompanies(before).at(-1)
      if (!match || !scan(current).some((hit) => hit.start === segmentStart + match.start)) return
      // Only convert the name the user just finished, so the caret never jumps.
      const tail = before.slice(match.end)
      if (!NAME_END.test(tail)) return

      const hit = { company: match.item, label: before.slice(match.start, match.end), start: segmentStart + match.start, end: caret }
      const token = tokenFor(hit, false)
      prompt.insert([token, tail], { at: { start: hit.start, end: caret }, reason: "imperative" })
      resolveLater(token, match.item)
      return
    }
  }

  // Once typing pauses, convert names the keystroke check missed: a name with nothing after it yet,
  // or text that arrived in one go (dictation, autocorrect). With the caret at the end, every name;
  // elsewhere only the name right before the caret, so the caret stays put.
  function detectWhenIdle() {
    const selection = prompt.editor.selection()
    if (prompt.editor.composing() || !selection || selection.start !== selection.end) return
    const hits = scan(prompt.getValue())
    if (caretAtEnd()) return convertToEnd(hits)
    const hit = hits.find((h) => h.end === selection.start)
    if (!hit) return
    const token = tokenFor(hit, false)
    prompt.insert([token], { at: { start: hit.start, end: hit.end }, reason: "imperative" })
    resolveLater(token, hit.company)
  }

  // Names the built-in list doesn't know are checked with Exa once typing pauses. A company that
  // comes back turns into a pill like any other, as long as the caret is still at the end.
  function lookUpUnknown() {
    const text = prompt.getValue().map((s) => (typeof s === "string" ? s : " ")).join("")
    const batch = candidates(text).slice(0, 4)
    const done = batch.map((name) => {
      setChecking((prev) => (prev.includes(name) ? prev : [...prev, name]))
      return checkName(name).then((company) => {
        setChecking((prev) => prev.filter((n) => n !== name))
        setPaused(lookupsPaused())
        if (!company || prompt.editor.composing() || !caretAtEnd()) return
        convertToEnd(scan(prompt.getValue()).filter((hit) => hit.company.id === company.id))
      })
    })
    // A long text has more names than one batch: check the next ones without waiting for another
    // pause. Only when Exa answered every name, so a failing lookup can't loop.
    Promise.all(done).then(() => {
      if (batch.length === 4 && batch.every(checked)) lookUpUnknown()
    })
  }

  function detectPasted() {
    if (!caretAtEnd()) return
    convertToEnd(scan(prompt.getValue()))
  }

  function revertToken(id: string) {
    const current = prompt.getValue()
    const index = current.findIndex((s) => typeof s !== "string" && s.id === id)
    if (index < 0) return false
    const token = current[index] as Token
    const start = offsetOf(current, index)
    // Replacing through to the end keeps the caret at the end when that's where it was.
    const to = caretAtEnd() ? valueLength(current) : start + 1
    const rest = to > start + 1 ? current.slice(index + 1) : []
    prompt.insert([token.label, ...rest], { at: { start, end: to }, reason: "imperative" })
    return true
  }

  function openCard(tokenId: string, companyId: string, anchor: Element) {
    setPicked(companyId)
    popover.open({ payload: { tokenId, companyId }, anchor })
  }

  function tokenElement(id: string) {
    return fieldRef.current?.querySelector(`[data-token-id="${CSS.escape(id)}"]`) ?? null
  }

  function swapCompany(tokenId: string, company: Company) {
    prompt.updateToken(tokenId, { value: company.id, label: company.name, data: { ready: true } })
    setPicked(company.id)
  }

  function applyAction(parts: PromptPart[]) {
    const next: TokenInputValue = parts.map((part, i) => {
      if (typeof part === "string") return part
      if ("command" in part) return { id: `command-${part.command}-${tokenCount.current++}`, type: "command", value: part.command, label: part.command }
      const company = getCompany(part.company)!
      return tokenFor({ company, label: company.name, start: i, end: i }, true)
    })
    setPicked(null)
    prompt.setValue(next, { reason: "imperative" })
    requestAnimationFrame(() => {
      prompt.focus({ at: "end" })
      lookUpUnknown()
    })
  }

  function handleChange(next: TokenInputValue, details: TokenInputValueChangeDetails) {
    const before = companyIds(value)
    const after = companyIds(next)
    const mentions = new Map<string, number>()
    for (const segment of next) {
      if (typeof segment === "string") for (const m of findCompanies(segment)) mentions.set(m.item.id, (mentions.get(m.item.id) ?? 0) + 1)
    }
    // A pill that turned back into text leaves its plain mentions alone; fewer mentions free them up.
    for (const id of before) if (!after.has(id)) dismissed.current.set(id, mentions.get(id) ?? 0)
    for (const [id, n] of dismissed.current) {
      const now = mentions.get(id) ?? 0
      if (now === 0) dismissed.current.delete(id)
      else if (now < n) dismissed.current.set(id, now)
    }

    setValue(next)
    clearTimeout(idleTimer.current)
    if (details.reason === "imperative") return
    const fixed = afterNewPill(next)
    lastConversion.current = null
    if (fixed) return
    if (details.reason === "undo" || details.reason === "redo") return
    if (details.reason === "paste" || details.reason === "drop") {
      queueMicrotask(detectPasted)
      idleTimer.current = setTimeout(lookUpUnknown, IDLE_MS)
      return
    }
    queueMicrotask(detectAtCaret)
    idleTimer.current = setTimeout(() => {
      detectWhenIdle()
      lookUpUnknown()
    }, IDLE_MS)
  }

  // The editor adds a space after a pill it inserts. That's wrong for a pill
  // made at the end of the text while typing paused: "Apple" + "t" should keep going as "Applet…",
  // punctuation should sit right after the name, and a space shouldn't double, or "Meta" + " Platforms"
  // never reads as Meta Platforms.
  function afterNewPill(next: TokenInputValue) {
    const conversion = lastConversion.current
    if (!conversion?.atEnd) return false
    const at = (list: TokenInputValue) => list.findIndex((s) => typeof s !== "string" && s.id === conversion.id)
    const i = at(next)
    const was = at(value)
    // Only the first keystroke after the pill: before it, just the space the editor adds (or nothing).
    if (i < 0 || was < 0 || !["", " "].includes((value[was + 1] as string | undefined) ?? "")) return false
    const after = typeof next[i + 1] === "string" ? (next[i + 1] as string) : ""
    const start = offsetOf(next, i)
    const token = next[i] as Token
    if (/^ [\p{L}\p{N}]$/u.test(after)) {
      queueMicrotask(() => prompt.insert([token.label + after.slice(1)], { at: { start, end: start + 1 + after.length }, reason: "imperative" }))
      return true
    }
    // A typed space or punctuation replaces the editor's space: "Apple?" and "Spotify, Netflix", not "Apple ?".
    if (after === "  " || /^ [^\p{L}\p{N}\s]$/u.test(after)) {
      queueMicrotask(() => prompt.insert([after.slice(1)], { at: { start: start + 1, end: start + 1 + after.length }, reason: "imperative" }))
      return true
    }
    return false
  }

  // Cmd+Z (or Escape, for a moment) straight after a conversion turns that pill back into text in one
  // step. The editor records the conversion as two undo steps, so its own first undo would appear to do nothing.
  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.altKey && event.key === "ArrowDown") {
      const selection = prompt.editor.selection()
      if (!selection) return
      let offset = 0
      for (const segment of prompt.getValue()) {
        const length = typeof segment === "string" ? segment.length : 1
        if (typeof segment !== "string" && (offset + 1 === selection.start || offset === selection.start)) {
          const el = tokenElement(segment.id!)
          if (el) {
            event.preventDefault()
            openCard(segment.id!, segment.value, el)
          }
          return
        }
        offset += length
      }
      return
    }
    const last = lastConversion.current
    if (!last) return
    const undo = (event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "z"
    const escape = event.key === "Escape" && last.escapable
    if ((undo || escape) && revertToken(last.id)) {
      event.preventDefault()
      lastConversion.current = null
    }
  }

  function send() {
    if (empty) return
    clearTimeout(idleTimer.current)
    const sent = withCompanyTokens(prompt.getValue())
    const ids = [...companyIds(sent)].filter((id) => getCompany(id))
    flip.current.skip = true
    onSend?.(sent, { companyIds: ids, topics: [...topics] }, () => {
      closePanel()
      setPicked(null)
    })
    prompt.clear()
    dismissed.current.clear()
    lastConversion.current = null
  }

  return (
    <div className="composer-wrap" ref={wrapRef} data-panel={panelOpen ? "" : undefined}>
      <div className="composer" ref={fieldRef}>
        <TokenInput
          controller={prompt}
          value={value}
          onValueChange={handleChange}
          submitShortcut="enter"
          onSubmit={send}
          tokenDeletion="revert"
          copy="label"
          getTokenDescription={(token) => {
            if (token.type === "command") return "command"
            const company = getCompany(token.value)
            return company ? `company, ${company.description}` : token.type
          }}
          renderToken={(token) => {
            if (token.type === "command") {
              return <TokenInputToken className="command-pill">/{token.label}</TokenInputToken>
            }
            const company = getCompany(token.value)
            return (
              <TokenInputToken
                data-ready={token.data?.ready ? "" : undefined}
                data-token-id={token.id}
                data-active={token.value === active ? "" : undefined}
                onClick={(event: React.MouseEvent<HTMLElement>) => openCard(token.id!, token.value, event.currentTarget)}
                {...(company && brandProps(company))}
              >
                {company && <CompanyLogo company={company} />}
                <span className="company-pill-label">{token.label}</span>
              </TokenInputToken>
            )
          }}
        >
          <TokenInputEditor
            onKeyDown={handleKeyDown}
            aria-label="Ask about companies, events or documents"
            placeholder="How is Spotify thinking about pricing?"
          />
          <TriggerMenu triggers={[{ char: "/", boundary: "word", type: "command" }]} autoHighlight>
            <TriggerMenuContent className="command-menu" sideOffset={6}>
              <TriggerMenuEmpty>No matching command</TriggerMenuEmpty>
              <TriggerMenuList>
                {COMMANDS.map((c) => (
                  <TriggerMenuItem key={c.value} value={c.value} label={c.value} className="command-item">
                    <TriggerMenuItemIcon>
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d={c.icon} />
                      </svg>
                    </TriggerMenuItemIcon>
                    <span className="command-name">/{c.value}</span>
                    <span className="command-hint">{c.hint}</span>
                  </TriggerMenuItem>
                ))}
              </TriggerMenuList>
            </TriggerMenuContent>
          </TriggerMenu>
        </TokenInput>
        <Button className="composer-send" aria-label="Send" disabled={empty} onClick={send}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </Button>
        {command === "compare" && listedCount < 2 ? (
          <p className="composer-hint" role="status">
            {listedCount === 0 ? "Add two companies to compare, like Spotify vs Netflix" : "Add one more company to compare"}
          </p>
        ) : (
          paused &&
          !panelOpen &&
          candidates(text).length > 0 && (
            <p className="composer-hint" role="status">
              Live company lookup is paused. Built-in and some well-known companies still work.
            </p>
          )
        )}
        <div className="topic-underlines" aria-hidden="true">
          {underlines.map((u, i) => (
            <span key={i} style={{ left: u.left, top: u.top, width: u.width }} />
          ))}
        </div>
      </div>
      {!started && !panelOpen && (
        // Stays in the layout while typing so the centred composer doesn't jump when it hides.
        <div className="examples" data-hidden={empty ? undefined : ""} inert={!empty}>
          <Toolbar className="examples-list" aria-label="Example questions">
            {EXAMPLES.map((example, i) => (
              <ToolbarButton key={example.label} className="example" style={{ "--i": i } as React.CSSProperties} onClick={() => applyAction(example.prompt)}>
                {example.label}
                <span className="example-tag" data-live={example.live ? "" : undefined}>
                  {example.live ? "Live" : "Sample"}
                </span>
              </ToolbarButton>
            ))}
          </Toolbar>
          <p className="examples-tip">
            Type <kbd>/</kbd> for commands like <span className="command-pill">/compare</span>
          </p>
          <p className="examples-tip examples-note">
            News for every company comes live from Exa. Only the Compare table uses sample numbers, for this demo.
          </p>
        </div>
      )}
      {panelOpen && (
        <ContextPanel
          command={command}
          companies={panelCompanies}
          topics={topics}
          latestTopic={latestTopic}
          active={active}
          onActiveChange={setPicked}
          onAction={applyAction}
          compact={started}
        />
      )}
      <Popover controller={popover}>
        <PopoverContent<CardPayload>
          className="pill-card"
          side="bottom"
          align="start"
          sideOffset={8}
          finalFocus={() => prompt.editor.element}
        >
          {(state) =>
            state.payload && (
              <PillCard
                key={state.payload.tokenId}
                payload={state.payload}
                onShow={() => {
                  setPicked(state.payload!.companyId)
                  popover.close()
                }}
                onRevert={() => {
                  revertToken(state.payload!.tokenId)
                  popover.close()
                }}
                onSwap={(company) => {
                  swapCompany(state.payload!.tokenId, company)
                  popover.close()
                }}
              />
            )
          }
        </PopoverContent>
      </Popover>
      <p className="sr-only" aria-live="polite">
        {detected.length ? `Detected ${detected.map((c) => c.name).join(", ")}. Escape to undo.` : ""}
      </p>
    </div>
  )
}

function PillCard({ payload, onShow, onRevert, onSwap }: { payload: CardPayload; onShow: () => void; onRevert: () => void; onSwap: (company: Company) => void }) {
  const [choosing, setChoosing] = React.useState(false)
  const company = getCompany(payload.companyId)
  const context = contextFor(payload.companyId)
  if (!company) return null
  if (choosing) {
    return (
      <div className="pill-card-body">
        <PopoverTitle className="pill-card-title">Which company did you mean?</PopoverTitle>
        <div className="pill-card-choices">
          {COMPANIES.filter((c) => c.id !== company.id).map((c) => (
            <Button key={c.id} className="pill-card-choice" onClick={() => onSwap(c)}>
              <CompanyLogo company={c} />
              {c.name}
              <span className="pill-card-choice-hint">{CONTEXTS[c.id]?.badge}</span>
            </Button>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="pill-card-body" {...brandProps(company)}>
      <div className="pill-card-identity">
        <CompanyLogo company={company} />
        <PopoverTitle className="pill-card-title">{context?.name ?? company.name}</PopoverTitle>
        {(context?.badge ?? company.tickers?.[0]) && <span className="context-badge">{context?.badge ?? company.tickers?.[0]}</span>}
      </div>
      <PopoverDescription className="pill-card-description">
        {company.description}
        {company.live?.exchange && ` · ${company.live.exchange}`}
        {company.tickers?.length ? ` · ${company.tickers[0]}` : ""}
        {company.live && company.tickers?.length ? (company.live.saved ? " · from a saved list" : " · found live") : ""}
      </PopoverDescription>
      <div className="pill-card-actions">
        <Button className="pill-card-action" data-primary="" onClick={onShow}>
          Show in context
        </Button>
        <Button className="pill-card-action" onClick={() => setChoosing(true)}>
          Change match
        </Button>
        <Button className="pill-card-action" onClick={onRevert}>
          Not a company
        </Button>
      </div>
    </div>
  )
}
