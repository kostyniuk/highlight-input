"use client"

import type { RefObject } from "react"
import { createParts } from "@ui-sdk/react/primitive"
import { notesList } from "./notes-list"
import { TURN_OF } from "./thread-data"
import type { Note } from "./types"

const parts = createParts(notesList, { root: "div", note: "div" })

export function sourceLabel(k: Note) {
  const t = TURN_OF.get(k.msgId)
  return t ? `Turn ${t.index + 1}` : ""
}

export function dropIndexAt(list: HTMLElement, y: number) {
  const notes = [...list.querySelectorAll<HTMLElement>("[data-note]")]
  const i = notes.findIndex((n) => {
    const r = n.getBoundingClientRect()
    return y < r.top + r.height / 2
  })
  return i < 0 ? notes.length : i
}

type Props = {
  ready: boolean
  rootRef: RefObject<HTMLElement | null>
  listRef: RefObject<HTMLDivElement | null>
  drop: { over: boolean; index: number } | null
  notes: Note[]
  onOpen: (k: Note) => void
  onRemove: (id: string) => void
  onOrderChange: (order: string[]) => void
}

export function NotesPanel({ ready, rootRef, listRef, drop, notes, onOpen, onRemove, onOrderChange }: Props) {
  const byId = new Map(notes.map((k) => [k.id, k]))
  const labels = Object.fromEntries(notes.map((k) => [k.id, `Note from ${sourceLabel(k)}: ${k.text.slice(0, 60)}`]))
  const line = drop?.over ? drop.index : null

  return (
    <aside className="shelf" ref={rootRef} aria-labelledby="notes-title" data-accepting={drop ? "" : undefined} data-over={drop?.over ? "" : undefined}>
      <div className="shelf-head">
        <h2 id="notes-title">Notes</h2>
        {notes.length > 0 && <span className="count">{notes.length}</span>}
      </div>
      <div className="shelf-scroll">
        {!ready ? null : notes.length === 0 ? (
          <div className="empty-box">Drop a selection here</div>
        ) : (
          <parts.Root
            ref={listRef}
            className="shelf-list"
            aria-labelledby="notes-title"
            order={notes.map((k) => k.id)}
            labels={labels}
            onOrderChange={(order) => onOrderChange(order)}
            onOpenNote={(id) => byId.get(id) && onOpen(byId.get(id)!)}
            onRemoveNote={(id) => onRemove(id)}
          >
            {({ order }) => {
              return (
                <>
                  {order.map((id, i) => {
                    const k = byId.get(id)
                    if (!k) return null
                    return (
              <parts.Note key={k.id} value={k.id} data-note={k.id} data-color={k.color} className="card" data-drop-before={line === i ? "" : undefined} aria-label={labels[k.id]}>
                <span className="card-text">{k.text}</span>
                <span className="card-src">{sourceLabel(k)}</span>
                <button
                  type="button"
                  className="icon-btn card-remove"
                  tabIndex={-1}
                  aria-hidden="true"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.preventDefault()
                    onRemove(k.id)
                  }}
                >
                  ×
                </button>
              </parts.Note>
                    )
                  })}
                  {line === order.length && <div className="drop-line" />}
                </>
              )
            }}
          </parts.Root>
        )}
      </div>
    </aside>
  )
}
