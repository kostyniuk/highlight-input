import * as React from "react"
import { findTopics } from "../lib/companies"

export type Underline = { left: number; top: number; width: number }

const EDITOR = '[data-slot="token-input-editor"]'

type Span = { start: number; end: number }

// Ranges in the editor's plain text (pills skipped) for each span `find` returns.
function rangesIn(editor: Element, find: (text: string) => Span[]) {
  const nodes: { node: Text; start: number }[] = []
  let text = ""
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest('[data-slot="token-input-host"]')
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  })
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    nodes.push({ node: node as Text, start: text.length })
    text += node.textContent
  }
  const locate = (offset: number) => {
    const entry = nodes.findLast((n) => n.start <= offset)!
    return [entry.node, offset - entry.start] as const
  }
  return find(text).map(({ start, end }) => {
    const range = new Range()
    range.setStart(...locate(start))
    range.setEnd(...locate(end))
    return range
  })
}

// The CSS Custom Highlight API paints the fill without touching the editor's DOM, so the
// token input keeps its selection, undo and input-method handling. Chrome ignores underline
// offset for ::highlight, so the underline is drawn as separate lines measured from the ranges.
function occurrences(words: string[]) {
  return (text: string) =>
    words.flatMap((word) => {
      const spans: Span[] = []
      for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + word.length)) spans.push({ start: at, end: at + word.length })
      return spans
    })
}

/** Highlights topics (fill plus a drawn underline) and the names in `checking` (fill only). */
export function useTopicHighlights(root: React.RefObject<HTMLElement | null>, deps: unknown, checking: string[] = []) {
  const [underlines, setUnderlines] = React.useState<Underline[]>([])
  const ranges = React.useRef<Range[]>([])
  const checkingKey = checking.join("\n")

  const measure = React.useCallback(() => {
    const overlay = root.current?.querySelector(".topic-underlines")
    const editor = root.current?.querySelector(EDITOR)
    if (!overlay || !editor) return
    const box = overlay.getBoundingClientRect()
    const visible = editor.getBoundingClientRect()
    const next: Underline[] = []
    for (const range of ranges.current) {
      for (const rect of range.getClientRects()) {
        if (rect.width < 1 || rect.bottom < visible.top || rect.bottom > visible.bottom) continue
        next.push({ left: rect.left - box.left, top: rect.bottom - box.top - 2, width: rect.width })
      }
    }
    setUnderlines(next)
  }, [root])

  React.useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const editor = root.current?.querySelector(EDITOR)
      if (!editor) return
      ranges.current = rangesIn(editor, findTopics)
      if (typeof CSS !== "undefined" && "highlights" in CSS) {
        CSS.highlights.set("topic", new Highlight(...ranges.current))
        CSS.highlights.set("checking", new Highlight(...rangesIn(editor, occurrences(checkingKey ? checkingKey.split("\n") : []))))
      }
      measure()
    })
    return () => cancelAnimationFrame(frame)
  }, [root, deps, checkingKey, measure])

  React.useEffect(() => {
    const editor = root.current?.querySelector(EDITOR)
    if (!editor) return
    const observer = new ResizeObserver(measure)
    observer.observe(editor)
    // A pill settling (sweep, logo) can rewrap the line without resizing the editor.
    const events = ["scroll", "transitionend", "animationend"]
    for (const event of events) editor.addEventListener(event, measure, { passive: true })
    document.fonts?.ready.then(measure)
    return () => {
      observer.disconnect()
      for (const event of events) editor.removeEventListener(event, measure)
      CSS.highlights?.delete("topic")
      CSS.highlights?.delete("checking")
    }
  }, [root, measure])

  return underlines
}
