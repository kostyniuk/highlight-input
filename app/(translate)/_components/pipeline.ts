// What happens around Translator.translate() to make mixed, real-world text come out right:
// split it into blocks, pick each block's language (scripts first, then the detector, then
// rules for the cases it gets wrong), leave English alone, and mask what must not be translated.

import type { Detection } from "./on-device"

export type Kept = "name" | "url" | "email" | "link" | "english"
export type Span = { text: string; kept?: Kept; href?: string; issue?: number }
export type BlockKind = "heading" | "para" | "item" | "button"
/** `masked` is the text the model was given, placeholders and all; English blocks never get one. */
export type Block = { kind: BlockKind; spans: Span[]; lang?: string; masked?: string }

type Detect = (text: string) => Promise<Detection[]>
type Translate = (text: string, from: string) => Promise<string>

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g

/** Headings (`# `), list items (`- `), a link alone on its line (a button), and paragraphs split by blank lines. */
export function parse(input: string): Block[] {
  const blocks: Block[] = []
  let para: string[] = []
  const flush = () => {
    if (para.length) blocks.push({ kind: "para", spans: inline(para.join(" ")) })
    para = []
  }
  for (const raw of input.split("\n")) {
    const line = raw.trim()
    const kind: BlockKind | null = line.startsWith("# ") ? "heading" : line.startsWith("- ") ? "item" : /^\[[^\]]+\]\([^)\s]+\)$/.test(line) ? "button" : null
    if (!line || kind) flush()
    if (kind) blocks.push({ kind, spans: inline(kind === "heading" || kind === "item" ? line.slice(2) : line) })
    else if (line) para.push(line)
  }
  flush()
  return blocks
}

function inline(text: string): Span[] {
  const spans: Span[] = []
  let at = 0
  for (const m of text.matchAll(LINK)) {
    if (m.index > at) spans.push({ text: text.slice(at, m.index) })
    spans.push({ text: m[1], href: m[2] })
    at = m.index + m[0].length
  }
  if (at < text.length) spans.push({ text: text.slice(at) })
  return spans
}

const plainText = (b: Block) => b.spans.map((s) => s.text).join("")

// --- picking each block's language ---

const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u
const HANGUL = /\p{Script=Hangul}/u
const HAN = /\p{Script=Han}/u
const SCANDINAVIAN = new Set(["sv", "no", "nb", "nn", "da"])
const words = (text: string) => text.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length

type Guess = { lang: string; confidence: number; weight: number; byScript: boolean; candidates: Detection[] }

export async function languages(blocks: Block[], detect: Detect, target: string): Promise<string[]> {
  const all = blocks.map(plainText).join("\n")
  const japaneseSomewhere = KANA.test(all)

  const guesses: Guess[] = []
  for (const b of blocks) {
    const text = plainText(b)
    const weight = text.replace(/\s/g, "").length
    // Scripts settle it before the detector, which is weak on short or mixed text.
    const script = KANA.test(text) ? "ja" : HANGUL.test(text) ? "ko" : HAN.test(text) ? (japaneseSomewhere ? "ja" : "zh") : null
    if (script) {
      guesses.push({ lang: script, confidence: 1, weight, byScript: true, candidates: [] })
      continue
    }
    const candidates = (await detect(text)).filter((c) => c.detectedLanguage !== "und")
    const top = candidates[0] ?? { detectedLanguage: target, confidence: 0 }
    guesses.push({ lang: top.detectedLanguage, confidence: top.confidence, weight, byScript: false, candidates })
  }

  // The languages the text is clearly written in, weighted by how much of it each has.
  const mass = new Map<string, number>()
  for (const g of guesses) if (g.byScript || (g.confidence >= 0.8 && words(plainText(blocks[guesses.indexOf(g)])) > 3)) mass.set(g.lang, (mass.get(g.lang) ?? 0) + g.weight)
  const by = (keep: (lang: string) => boolean) => [...mass].filter(([l]) => keep(l)).sort((a, b) => b[1] - a[1])[0]?.[0]
  const main = by(() => true) ?? target
  const mainScandinavian = by((l) => SCANDINAVIAN.has(l))

  return guesses.map((g, i) => {
    if (g.byScript) return g.lang
    const text = plainText(blocks[i])
    // Block by block, Swedish, Norwegian and Danish are nearly impossible to tell apart.
    if (SCANDINAVIAN.has(g.lang) && mainScandinavian) return mainScandinavian
    // Short blocks need a sure detection. Otherwise take the likeliest language the text already uses.
    if (words(text) <= 3 && g.confidence < 0.9) return g.candidates.find((c) => mass.has(c.detectedLanguage))?.detectedLanguage ?? main
    // Latin text the detector isn't sure about is most likely English.
    if (g.confidence < 0.6) return target
    return g.lang
  })
}

// --- masking ---

const URL_OR_EMAIL = /https?:\/\/[^\s<>()\]]+[^\s<>()\].,;:!?'"]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
const PLACEHOLDER = /\[\s*([UNL])\s*(\d+)\s*\]/g
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Names match any casing, with or without a possessive: Hoshino, HOSHINO, Hoshino's. */
function nameMatcher(names: string[]) {
  const parts = names
    .map((n) => n.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((n) => (/^[\p{Script=Latin}\s\d'’.-]+$/u.test(n) ? `\\b${escape(n)}(?:['’]s)?\\b` : escape(n)))
  return parts.length ? new RegExp(parts.join("|"), "giu") : null
}

export type Masked = { text: string; slots: Span[] }

function mask(block: Block, names: RegExp | null): Masked {
  const slots: Span[] = []
  const slot = (span: Span) => `[${span.href ? "L" : span.kept === "name" ? "N" : "U"}${slots.push(span)}]`
  let text = ""
  for (const s of block.spans) {
    if (s.href) {
      text += slot({ text: s.text, href: s.href, kept: "link" })
      continue
    }
    let piece = s.text.replace(URL_OR_EMAIL, (m) => slot({ text: m, kept: m.includes("@") && !m.startsWith("http") ? "email" : "url" }))
    if (names) piece = piece.replace(names, (m) => slot({ text: m, kept: "name" }))
    text += piece
  }
  return { text, slots }
}

/** Puts the originals back, or returns null if the model lost, repeated or mangled a placeholder. */
function unmask(translated: string, slots: Span[]): Span[] | null {
  const seen = new Map<number, number>()
  for (const m of translated.matchAll(PLACEHOLDER)) seen.set(Number(m[2]), (seen.get(Number(m[2])) ?? 0) + 1)
  if (seen.size !== slots.length || [...seen.values()].some((n) => n !== 1)) return null
  const spans: Span[] = []
  let at = 0
  for (const m of translated.matchAll(PLACEHOLDER)) {
    if (m.index > at) spans.push({ text: translated.slice(at, m.index) })
    spans.push(slots[Number(m[2]) - 1])
    at = m.index + m[0].length
  }
  if (at < translated.length) spans.push({ text: translated.slice(at) })
  return spans
}

/** The fallback that makes masking safe: translate the text between placeholders piece by piece. */
async function inPieces(masked: Masked, translate: (t: string) => Promise<string>): Promise<Span[]> {
  const spans: Span[] = []
  const parts = masked.text.split(/(\[[UNL]\d+\])/)
  for (const part of parts) {
    const m = /^\[[UNL](\d+)\]$/.exec(part)
    if (m) spans.push(masked.slots[Number(m[1]) - 1])
    else if (/\p{L}/u.test(part)) {
      const lead = part.match(/^\s*/)![0]
      const trail = part.match(/\s*$/)![0]
      spans.push({ text: lead + (await translate(part.trim())) + trail })
    } else if (part) spans.push({ text: part })
  }
  return spans
}

// --- the whole thing ---

export type Options = { names: string[]; target: string; detect: Detect; translate: Translate }

/** A block ready for the model: its language, and unless it's already in the target language, its masked text. */
export type Prepared = { block: Block; lang: string; masked?: Masked }

/** Step one: split the text into blocks, pick each block's language and mask what must not be translated. */
export async function prepare(input: string, { names, target, detect }: Pick<Options, "names" | "target" | "detect">): Promise<Prepared[]> {
  const blocks = parse(input)
  const langs = await languages(blocks, detect, target)
  const matcher = nameMatcher(names)
  return blocks.map((block, i) => (langs[i] === target ? { block, lang: langs[i] } : { block, lang: langs[i], masked: mask(block, matcher) }))
}

/** Step two: translate each block from its own language and put the masked parts back. */
export async function translatePrepared(prepared: Prepared[], { names, translate }: Pick<Options, "names" | "translate">): Promise<Block[]> {
  const matcher = nameMatcher(names)
  const out: Block[] = []
  for (const { block, lang, masked: original } of prepared) {
    if (!original) {
      // Already in the target language: keep it word for word instead of letting the model paraphrase it.
      out.push({ ...block, lang, spans: block.spans.map((s) => ({ ...s, kept: s.href ? "link" : (s.kept ?? "english") })) })
      continue
    }
    const from = (t: string) => translate(t, lang)
    const masked = { text: original.text, slots: original.slots.map((s) => ({ ...s })) }
    // Link texts are translated on their own; their targets never go near the model.
    for (const s of masked.slots) if (s.kept === "link" && !(matcher && new RegExp(`^(?:${matcher.source})$`, "iu").test(s.text))) s.text = await from(s.text)
    const onlySlots = !/\p{L}/u.test(masked.text.replace(/\[[UNL]\d+\]/g, ""))
    const spans = onlySlots ? (unmask(masked.text, masked.slots) ?? []) : (unmask(await from(masked.text), masked.slots) ?? (await inPieces(masked, from)))
    out.push({ ...block, lang, spans, masked: masked.text })
  }
  return out
}

export async function translateCarefully(input: string, options: Options): Promise<Block[]> {
  return translatePrepared(await prepare(input, options), options)
}

/** What most apps do: detect the language of the whole input, then translate all of it from that. */
export async function translatePlainly(input: string, { target, detect, translate }: Pick<Options, "target" | "detect" | "translate">) {
  // Detect on what a reader sees, not on link markup and URLs, which read as English to the detector.
  const top = (await detect(parse(input).map(plainText).join("\n")))[0]
  const lang = top?.detectedLanguage ?? target
  const text = lang === target ? input : await translate(input, lang)
  return { lang, confidence: top?.confidence ?? 0, blocks: parse(text) }
}

// --- checking a translation ---

export type Issue = { n: number; text: string }

const SENTENCE = /[^.!?。！？]+[.!?。！？]*/gu

/**
 * Finds what went wrong in a translation, the same way for any output: kept names that changed,
 * sentences still in another language, and blocks that ran together. Marks each place it found.
 */
export async function findIssues(input: string, output: Block[], { names, target, detect }: Pick<Options, "names" | "target" | "detect">) {
  const source = parse(input)
  const issues: Issue[] = []
  const add = (text: string) => issues.push({ n: issues.length + 1, text }) && issues.length
  const blocks = output.map((b) => ({ ...b, spans: b.spans.map((s) => ({ ...s })) }))

  const flag = (needle: string, n: number, caseSensitive = true) => {
    for (const b of blocks)
      b.spans = b.spans.flatMap((s) => {
        if (s.kept || s.issue) return [s]
        const at = caseSensitive ? s.text.indexOf(needle) : s.text.toLowerCase().indexOf(needle.toLowerCase())
        if (at < 0) return [s]
        return [{ ...s, text: s.text.slice(0, at) }, { ...s, text: s.text.slice(at, at + needle.length), issue: n }, { ...s, text: s.text.slice(at + needle.length) }].filter((x) => x.text)
      })
  }

  // Names: every way a kept name is written in the source should come back exactly so.
  const sourceText = source.map(plainText).join("\n")
  const outText = () => blocks.map(plainText).join("\n")
  const matcher = nameMatcher(names)
  if (matcher) {
    const forms = new Map<string, number>()
    for (const m of sourceText.matchAll(matcher)) forms.set(m[0], (forms.get(m[0]) ?? 0) + 1)
    for (const [form, count] of forms) {
      const kept = outText().split(form).length - 1
      if (kept >= count) continue
      const n = add(kept ? `${form} kept ${kept} of ${count} times` : `${form} renamed`)
      // A different casing of the same name is easy to point at.
      for (const m of outText().matchAll(new RegExp(escape(form), "giu"))) if (m[0] !== form) flag(m[0], n)
    }
  }

  // Sentences the translation left in another language.
  const left = new Map<string, string[]>()
  for (const b of blocks)
    for (const s of b.spans) {
      if (s.kept || s.href) continue
      for (const m of s.text.matchAll(SENTENCE)) {
        const sentence = m[0].trim()
        if (words(sentence) < 2) continue
        const top = (await detect(sentence))[0]
        if (top && top.detectedLanguage !== target && top.detectedLanguage !== "und" && top.confidence >= 0.7) left.set(top.detectedLanguage, [...(left.get(top.detectedLanguage) ?? []), sentence])
      }
    }
  const langName = new Intl.DisplayNames(["en"], { type: "language" })
  for (const [lang, sentences] of left) {
    const n = add(`${langName.of(lang) ?? lang} left untranslated`)
    for (const sentence of sentences) flag(sentence, n)
  }

  // Structure: headings, paragraphs, list items and buttons should stay apart.
  if (output.length < source.length) add(`${source.length} segments run into ${output.length}`)

  return { issues, blocks }
}
