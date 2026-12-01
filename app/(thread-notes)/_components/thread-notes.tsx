"use client"

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import {
  announce,
  bindDrag,
  bindDragPreview,
  createAutoScroll,
  createLocalStorage,
  dragThreshold,
  matchesShortcut,
  type DragPreview,
} from "@ui-sdk/core"
import { Popover, PopoverContent, PopoverTitle } from "@ui-sdk/react/popover"
import { Resizable, ResizableHandle, ResizablePanel } from "@ui-sdk/react/resizable"
import { THREAD } from "./thread-data"
import { MessageView } from "./message-view"
import { NotesPanel, dropIndexAt, sourceLabel } from "./notes-panel"
import { TurnRail, type Turn } from "./turn-rail"
import { SearchPalette } from "./search-palette"
import { ThemeSwitch } from "../../_shared/theme"
import { NOTE_COLORS, type Note, type Mark, type Part } from "./types"

type Pending = { parts: Part[]; text: string; range: Range }

const storage = createLocalStorage("thread-notes:notes")

function load(): Note[] {
  try {
    return JSON.parse(storage.get() ?? "[]")
  } catch {
    return []
  }
}

let seq = 0
const newId = () => `k${Date.now().toString(36)}${(seq++).toString(36)}`

const onSelection = (p: Pending, e: { clientX: number; clientY: number }) =>
  [...p.range.getClientRects()].some(
    (r) => e.clientX >= r.left - 2 && e.clientX <= r.right + 2 && e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4
  )
const inside = (r: DOMRect | undefined, x: number, y: number) => !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom

function offsetIn(block: HTMLElement, node: Node, offset: number) {
  const r = document.createRange()
  r.selectNodeContents(block)
  r.setEnd(node, offset)
  return r.toString().length
}

function partsOf(range: Range, root: HTMLElement): Part[] {
  const parts: Part[] = []
  for (const el of root.querySelectorAll<HTMLElement>("[data-block]")) {
    if (!range.intersectsNode(el)) continue
    const len = el.textContent?.length ?? 0
    let start = el.contains(range.startContainer) ? offsetIn(el, range.startContainer, range.startOffset) : 0
    let end = el.contains(range.endContainer) ? offsetIn(el, range.endContainer, range.endOffset) : len
    const text = el.textContent!.slice(start, end)
    start += text.length - text.trimStart().length
    end -= text.length - text.trimEnd().length
    if (end <= start) continue
    const [msgId, b] = el.dataset.block!.split(":")
    parts.push({ msgId, block: Number(b), start, end })
  }
  return parts
}

// Rect sizes divided by layout sizes, so scrolling stays right under CSS zoom or a scaled page.
function scrollWithin(sc: HTMLElement, el: Element, align: "center" | "top") {
  const box = sc.getBoundingClientRect()
  const scale = box.height / sc.clientHeight || 1
  const r = el.getBoundingClientRect()
  const offset = (r.top - box.top) / scale
  const top = align === "center" ? offset - (sc.clientHeight - r.height / scale) / 2 : offset - 24
  sc.scrollTo({ top: Math.max(0, sc.scrollTop + top), behavior: "smooth" })
}

const THREADS = [
  { group: "Today", items: ["Ship the stock-chat demo", "Exa billing on Vercel", "Caret jumps after a pill"] },
  { group: "Yesterday", items: ["Launch post copy", "OG image for the demo", "Dark mode tokens"] },
  { group: "Last week", items: ["Next 16 caching", "Pill hit area on iOS", "Vitest setup", "Company list format"] },
]

export function ThreadNotes() {
  const [notes, setNotes] = useState<Note[]>([])
  const [pending, setPending] = useState<Pending | null>(null)
  const lastUp = useRef({ t: -Infinity, x: 0, y: 0 })
  const [drop, setDrop] = useState<{ over: boolean; index: number } | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const shelfList = useRef<HTMLDivElement>(null)
  const shelfEl = useRef<HTMLElement>(null)
  const dragSource = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const cursor = useRef<string | null>(null)
  const nextColor = notes.length ? (Math.max(...notes.map((k) => k.color)) + 1) % NOTE_COLORS : 0

  // Open at the latest message, like a chat you come back to. The inline script after the
  // thread does it before the first paint; this covers client-side navigation.
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  // Saved notes load before the first client paint, so the panel never flashes its empty state.
  const loaded = useRef(false)
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    if (loaded.current) return
    loaded.current = true
    setNotes(load())
    setReady(true)
  }, [])
  // With the selection gone, the cursor shouldn't keep offering to grab it.
  useEffect(() => {
    if (!pending) delete scroller.current?.dataset.overSelection
  }, [pending])

  useEffect(() => {
    if (loaded.current) storage.set(JSON.stringify(notes))
  }, [notes])

  const marksByMsg = useMemo(() => {
    const map = new Map<string, Mark[]>()
    for (const k of notes)
      for (const p of k.parts) map.set(p.msgId, [...(map.get(p.msgId) ?? []), { id: k.id, block: p.block, start: p.start, end: p.end, color: k.color }])
    return map
  }, [notes])

  const ordered = useMemo(() => {
    const index = new Map(THREAD.map((m, i) => [m.id, i]))
    return [...notes].sort((a, b) => index.get(a.msgId)! - index.get(b.msgId)! || a.parts[0].block - b.parts[0].block || a.parts[0].start - b.parts[0].start)
  }, [notes])

  const flash = (el: Element | null | undefined) => {
    if (!el) return
    el.classList.remove("flash")
    void (el as HTMLElement).offsetWidth
    el.classList.add("flash")
    setTimeout(() => el.classList.remove("flash"), 1500)
  }

  const save = useCallback(
    (p: Pending, at = 0) => {
      const note: Note = { id: newId(), msgId: p.parts[0].msgId, parts: p.parts, text: p.text, color: nextColor }
      setNotes((all) => [...all.slice(0, at), note, ...all.slice(at)])
      announce(`Saved a note from ${sourceLabel(note)}.`)
      window.getSelection()?.removeAllRanges()
      setPending(null)
      requestAnimationFrame(() => flash(document.querySelector(`[data-note="${note.id}"]`)))
    },
    [nextColor]
  )

  const readSelection = useCallback(() => {
    if (dragging.current) return
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || !sel.rangeCount || !scroller.current) return setPending(null)
    const range = sel.getRangeAt(0)
    if (!scroller.current.contains(range.commonAncestorContainer)) return setPending(null)
    const parts = partsOf(range, scroller.current)
    if (!parts.length) return setPending(null)
    const text = parts
      .map((pt) => scroller.current!.querySelector(`[data-block="${pt.msgId}:${pt.block}"]`)!.textContent!.slice(pt.start, pt.end))
      .join("\n")
    setPending({ parts, text, range: range.cloneRange() })
  }, [])

  // Pressing on the selection starts the drag, so the browser neither clears the
  // selection nor starts its own text drag.
  const onThreadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pending || e.button !== 0 || !onSelection(pending, e)) return
    // A third quick press grows the selection to the paragraph; leave that to the browser.
    const up = lastUp.current
    if (e.timeStamp - up.t < 400 && Math.hypot(e.clientX - up.x, e.clientY - up.y) < 6) return
    e.preventDefault()
    dragSelection(e.currentTarget, e.nativeEvent, pending)
  }

  const onThreadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    lastUp.current = { t: e.timeStamp, x: e.clientX, y: e.clientY }
  }

  // A grab cursor over the selection says it can be dragged.
  const onThreadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging.current) return
    const over = !!pending && onSelection(pending, e)
    if (over) e.currentTarget.dataset.overSelection = ""
    else delete e.currentTarget.dataset.overSelection
  }

  const dragSelection = (el: HTMLElement, event: PointerEvent, p: Pending) => {
    const source = dragSource.current!
    let preview: DragPreview | undefined
    let target: { over: boolean; index: number } = { over: false, index: 0 }
    const scroll = createAutoScroll({ edge: 48, speed: 16, ignore: () => preview?.el })
    bindDrag(el, event, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onStart: (event) => {
        dragging.current = true
        source.style.left = `${event.clientX + 12}px`
        source.style.top = `${event.clientY + 8}px`
        source.hidden = false
        preview = bindDragPreview(source, { x: event.clientX, y: event.clientY })
        source.hidden = true
        document.documentElement.dataset.dragging = ""
        setPending(null)
      },
      onMove: ({ x, y }) => {
        // Keep the card on screen when the pointer nears the right edge.
        preview?.move(Math.min(x, window.innerWidth - 272), y)
        scroll.update(x, y)
        const over = inside(shelfEl.current?.getBoundingClientRect(), x, y)
        target = { over, index: over && shelfList.current ? dropIndexAt(shelfList.current, y) : 0 }
        if (preview) {
          if (over) preview.el.dataset.over = ""
          else delete preview.el.dataset.over
        }
        setDrop(target)
      },
      onEnd: (_event, canceled) => {
        scroll.stop()
        preview?.remove()
        setDrop(null)
        delete document.documentElement.dataset.dragging
        const wasDragging = dragging.current
        dragging.current = false
        if (!wasDragging) {
          window.getSelection()?.removeAllRanges()
          setPending(null)
          return
        }
        if (!canceled && target.over) save(p, target.index)
        else {
          setPending(p)
          announce("Note not saved.")
        }
      },
    })
  }

  const reveal = useCallback((msgId: string, noteId?: string) => {
    const target = (noteId && document.querySelector(`[data-kept~="${noteId}"]`)) || document.getElementById(msgId)
    if (target && scroller.current) scrollWithin(scroller.current, target, "center")
    if (noteId) document.querySelectorAll(`[data-kept~="${noteId}"]`).forEach((el) => flash(el))
    else flash(target)
  }, [])

  const openNote = useCallback(
    (k: Note) => {
      cursor.current = k.id
      reveal(k.msgId, k.id)
      announce(`Showing the note from ${sourceLabel(k)}.`)
    },
    [reveal]
  )

  const toTurn = useCallback((t: Turn) => {
    const el = document.getElementById(t.ids[0])
    const sc = scroller.current
    if (!el || !sc) return
    scrollWithin(sc, el, "top")
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest("input, textarea, [contenteditable], [role=dialog], [role=listbox], [role=group]")) return
      if (pending && (matchesShortcut(e, "n") || matchesShortcut(e, "enter"))) {
        e.preventDefault()
        save(pending)
        return
      }
      if (!ordered.length) return
      const step = matchesShortcut(e, "j") ? 1 : matchesShortcut(e, "k") ? -1 : 0
      if (!step) return
      e.preventDefault()
      const at = ordered.findIndex((k) => k.id === cursor.current)
      openNote(ordered[(at + step + ordered.length) % ordered.length])
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [pending, save, ordered, openNote])

  const remove = useCallback((id: string) => {
    setNotes((all) => all.filter((k) => k.id !== id))
    announce("Note removed.")
  }, [])
  const reorder = useCallback((order: string[]) => {
    setNotes((all) => order.map((id) => all.find((k) => k.id === id)!).filter(Boolean))
  }, [])

  return (
    <div className="app">
      <nav className="side" aria-label="Chats">
        <button type="button" className="new-chat">
          New chat
        </button>
        <SearchPalette open={searchOpen} onOpenChange={setSearchOpen} notes={ordered} onNote={openNote} onMessage={(id) => reveal(id)} />
        <div className="side-list">
          {THREADS.map((g) => (
            <div key={g.group} className="side-group">
              <div className="side-label">{g.group}</div>
              {g.items.map((title, i) => (
                <a key={title} className="side-item" aria-current={g.group === "Today" && i === 0 ? "page" : undefined}>
                  {title}
                </a>
              ))}
            </div>
          ))}
        </div>
        <ThemeSwitch className="theme-switch" />
      </nav>

      <Resizable className="main" autoSaveId="thread-notes-layout">
        <ResizablePanel id="thread" minSize={50} className="thread-panel">
          <div className="thread-area">
            <header className="thread-head">
              <h1>Ship the stock-chat demo</h1>
            </header>
            <div
              className="thread"
              ref={scroller}
              onPointerDown={onThreadPointerDown}
              onPointerMove={onThreadPointerMove}
              onPointerUp={onThreadPointerUp}
              onMouseUp={readSelection}
              onKeyUp={readSelection}
              onDragStart={(e) => e.preventDefault()}
              tabIndex={-1}
            >
              <div className="thread-inner">
                {THREAD.map((m) => (
                  <MessageView key={m.id} message={m} marks={marksByMsg.get(m.id) ?? EMPTY} />
                ))}
              </div>
            </div>
            <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCROLL_TO_LATEST }} />
            <div className="composer-wrap">
              <div className="composer">
                <span className="composer-input">Ask a follow-up…</span>
                <span className="composer-send" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                </span>
              </div>
            </div>
            <TurnRail scroller={scroller} notes={notes} onSelect={toTurn} />
          </div>
        </ResizablePanel>
        <ResizableHandle aria-label="Resize notes" className="handle" />
        <ResizablePanel id="shelf" defaultSize={28} minSize={20} maxSize={40} collapsible className="shelf-panel">
          <NotesPanel ready={ready} rootRef={shelfEl} listRef={shelfList} notes={notes} drop={drop} onOpen={openNote} onRemove={remove} onOrderChange={reorder} />
        </ResizablePanel>
      </Resizable>

      <div ref={dragSource} className="drag-source" data-color={nextColor} hidden aria-hidden="true">
        <span className="drag-source-text">{pending && preview(pending.text)}</span>
      </div>

      <Popover
        open={!!pending}
        onOpenChange={(open, details) => {
          if (open) return
          const ev = details.event
          if (pending && ev instanceof PointerEvent && ev.type === "pointerdown" && onSelection(pending, ev)) return details.cancel()
          setPending(null)
        }}
      >
        <PopoverContent
          className="sel-pop"
          anchor={pending ? { getBoundingClientRect: () => pending.range.getClientRects()[0] ?? pending.range.getBoundingClientRect() } : null}
          side="top"
          sideOffset={8}
          initialFocus="none"
        >
          <PopoverTitle className="sr-only">Selected text</PopoverTitle>
          <button type="button" className="pop-btn" aria-keyshortcuts="N" onClick={() => pending && save(pending)}>
            <span className="swatch" data-color={nextColor} aria-hidden="true" />
            Save note
            <kbd className="pop-kbd" aria-hidden="true">N</kbd>
          </button>
        </PopoverContent>
      </Popover>
    </div>
  )
}

const EMPTY: Mark[] = []

// The drag copy keeps the card's size but not its line clamp, so the text is trimmed as well.
const preview = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim()
  return flat.length > 110 ? `${flat.slice(0, 110).trimEnd()}…` : flat
}

// Runs while the HTML is parsed, before the first paint, so the thread never shows its top first.
const SCROLL_TO_LATEST = `(function(){var s=document.currentScript,t=s&&s.previousElementSibling;if(t)t.scrollTop=t.scrollHeight})()`
