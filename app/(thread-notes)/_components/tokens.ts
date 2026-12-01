export type TokenKind = "link" | "path" | "command" | "number" | "error"
export type Token = { start: number; end: number; kind: TokenKind }

const PATTERNS: [TokenKind, RegExp][] = [
  ["error", /\b(?:Type error|Error): [^\n]+/g],
  ["link", /https?:\/\/[^\s,)]+[^\s,).]/g],
  ["command", /\b(?:npm run \w+|vercel env (?:pull \.env\.local|ls)|vercel logs [\w-]+(?: --since \w+)?)/g],
  ["path", /(?:\b(?:app|~)\/[\w./\-[\]]+[\w\]]|\.env\.local\b)/g],
  ["number", /\$\d+(?:[.,]\d+)?|\b\d[\d,]*\s?(?:ms|days|hours|searches)\b|\b40[23]\b|\b503\b/g],
]

export function findTokens(text: string): Token[] {
  const found: Token[] = []
  for (const [kind, re] of PATTERNS) {
    for (const m of text.matchAll(re)) {
      const start = m.index!
      const end = start + m[0].length
      if (found.some((t) => start < t.end && end > t.start)) continue
      found.push({ start, end, kind })
    }
  }
  return found.sort((a, b) => a.start - b.start)
}

export type Range = { id: string; start: number; end: number }
export type Piece = { start: number; end: number; token?: Token; kept: string[] }

export function pieces(text: string, tokens: Token[], kept: Range[]): Piece[] {
  const cuts = new Set([0, text.length])
  for (const r of [...tokens, ...kept]) {
    cuts.add(Math.max(0, Math.min(text.length, r.start)))
    cuts.add(Math.max(0, Math.min(text.length, r.end)))
  }
  const sorted = [...cuts].sort((a, b) => a - b)
  const out: Piece[] = []
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i]
    const end = sorted[i + 1]
    if (start === end) continue
    out.push({
      start,
      end,
      token: tokens.find((t) => t.start <= start && t.end >= end),
      kept: kept.filter((k) => k.start <= start && k.end >= end).map((k) => k.id),
    })
  }
  return out
}
