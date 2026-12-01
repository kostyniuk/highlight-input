"use client"

import { useEffect, useRef, useState, type RefObject } from "react"
import { createParts } from "@ui-sdk/react/primitive"
import { createTooltipController, Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { TURNS, TURN_OF, type Turn } from "./thread-data"
import { turnRail } from "./turn-rail-primitive"

export type { Turn }
import type { Note } from "./types"


const parts = createParts(turnRail, { root: "div", turn: "button" })
const LABELS = Object.fromEntries(TURNS.map((t) => [String(t.index), t.userText || "Start of thread"]))
const SPACING = 8

export function TurnRail({ scroller, notes, onSelect }: { scroller: RefObject<HTMLDivElement | null>; notes: Note[]; onSelect: (turn: Turn) => void }) {
  const [tip] = useState(() => createTooltipController<Turn>())
  const [inView, setInView] = useState<Set<number>>(new Set())
  const [current, setCurrent] = useState(0)
  const rail = useRef<HTMLDivElement>(null)
  const previewed = useRef<HTMLElement | null>(null)

  const noted = new Map<number, number[]>()
  for (const k of notes) {
    const t = TURN_OF.get(k.msgId)
    if (t) noted.set(t.index, [...(noted.get(t.index) ?? []), k.color])
  }

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    // Measured against the scroller's box: offsetTop is relative to the nearest positioned
    // ancestor, which isn't the scroller here.
    const update = () => {
      const box = el.getBoundingClientRect()
      const seen = new Set<number>()
      let current = 0
      for (const t of TURNS) {
        const a = document.getElementById(t.ids[0])
        const b = document.getElementById(t.ids[t.ids.length - 1])
        if (!a || !b) continue
        const start = a.getBoundingClientRect().top - box.top
        const end = b.getBoundingClientRect().bottom - box.top
        if (end > 40 && start < box.height - 40) seen.add(t.index)
        if (start <= 64) current = t.index
      }
      // The last turn may never reach the top, so at the end of the thread it's the current one.
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) current = TURNS.length - 1
      setInView(seen)
      setCurrent(current)
    }
    update()
    el.addEventListener("scroll", update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener("scroll", update)
      ro.disconnect()
    }
  }, [scroller])

  const [anchor] = useState(() => ({ getBoundingClientRect: () => (previewed.current ?? rail.current!).getBoundingClientRect() }))
  const prev = TURNS[current - 1]
  const next = TURNS[current + 1]

  return (
    <div className="rail-wrap">
      <div className="rail" ref={rail} style={{ height: `min(${(TURNS.length - 1) * SPACING}px, calc(100% - 14rem))` }}>
        <RailNav dir="previous" disabled={!prev} onClick={() => prev && onSelect(prev)} />
        <parts.Root
          className="rail-strips"
          aria-label="Turns in this chat"
          value={String(current)}
          labels={LABELS}
          onValueChange={(key) => onSelect(TURNS[Number(key)])}
          onPreviewChange={(key) => {
            if (key === null) {
              previewed.current = null
              tip.close()
              return
            }
            previewed.current = rail.current?.querySelector<HTMLElement>(`[data-turn="${key}"]`) ?? null
            void tip.open({ payload: TURNS[Number(key)], anchor })
          }}
        >
          {TURNS.map((t) => {
            const colors = noted.get(t.index)
            return (
              <parts.Turn
                key={t.id}
                value={String(t.index)}
                data-turn={t.index}
                aria-label={`Turn ${t.index + 1}: ${LABELS[String(t.index)].slice(0, 80)}${colors ? `, ${colors.length} note${colors.length > 1 ? "s" : ""}` : ""}`}
                className="strip"
                data-in-view={inView.has(t.index) ? "" : undefined}
                data-noted={colors ? "" : undefined}
                data-color={colors?.[0]}
                style={{ top: `${(t.index / (TURNS.length - 1)) * 100}%` }}
              >
                {colors?.slice(0, 3).map((c, j) => (
                  <span key={j} className="strip-note" data-color={c} style={{ left: 30 + j * 8 }} aria-hidden="true" />
                ))}
              </parts.Turn>
            )
          })}
        </parts.Root>
        <RailNav dir="next" disabled={!next} onClick={() => next && onSelect(next)} />
      </div>
      <Tooltip controller={tip}>
        <TooltipContent<Turn> side="right" align="center" sideOffset={14} className="rail-preview">
          {(state) => {
            const t = state.payload
            if (!t) return null
            const colors = noted.get(t.index)
            return (
              <>
                <span className="rail-preview-user">{t.userText || "Start of thread"}</span>
                {t.assistantText && <span className="rail-preview-ai">{t.assistantText}</span>}
                {colors && (
                  <span className="rail-preview-notes">
                    {colors.map((c, j) => (
                      <span key={j} className="swatch" data-color={c} />
                    ))}
                    {colors.length} note{colors.length > 1 ? "s" : ""}
                  </span>
                )}
              </>
            )
          }}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}

function RailNav({ dir, disabled, onClick }: { dir: "previous" | "next"; disabled: boolean; onClick: () => void }) {
  const label = dir === "previous" ? "Previous turn" : "Next turn"
  return (
    <Tooltip>
      <TooltipTrigger className={`rail-nav rail-nav-${dir}`} aria-label={label} aria-disabled={disabled || undefined} onClick={onClick}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={dir === "previous" ? "m18 15-6-6-6 6" : "m6 9 6 6 6-6"} />
        </svg>
      </TooltipTrigger>
      <TooltipContent side={dir === "previous" ? "top" : "bottom"} className="tick-tip">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
