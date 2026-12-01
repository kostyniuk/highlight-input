"use client"

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandItemText,
  CommandList,
} from "@ui-sdk/react/command"
import { Dialog, DialogBackdrop, DialogContent, DialogShortcut, DialogTitle, DialogTrigger } from "@ui-sdk/react/dialog"
import { sourceLabel } from "./notes-panel"
import { THREAD } from "./thread-data"
import type { Note } from "./types"

const LINES = THREAD.flatMap((m, i) =>
  m.blocks.flatMap((b, j) =>
    b.text.split("\n").filter((l) => l.trim()).map((line, n) => ({
      value: `line:${m.id}:${j}:${n}`,
      msgId: m.id,
      text: line.length > 120 ? `${line.slice(0, 120)}…` : line,
      meta: `#${i + 1} · ${m.role === "user" ? "You" : "Assistant"}`,
    }))
  )
)

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  notes: Note[]
  onNote: (k: Note) => void
  onMessage: (msgId: string) => void
}

export function SearchPalette({ open, onOpenChange, notes, onNote, onMessage }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger shortcut="mod+k" className="btn">
        Search <DialogShortcut className="kbd" />
      </DialogTrigger>
      <DialogBackdrop className="backdrop" />
      <DialogContent className="palette">
        <DialogTitle className="sr-only">Search the thread</DialogTitle>
        <Command
          filter="contains"
          onAction={(value) => {
            onOpenChange(false)
            if (value.startsWith("note:")) {
              const k = notes.find((x) => x.id === value.slice(5))
              if (k) setTimeout(() => onNote(k), 60)
            } else {
              setTimeout(() => onMessage(value.split(":")[1]), 60)
            }
          }}
        >
          <CommandInput aria-label="Search notes items and the thread" placeholder="Search notes items, then the whole thread…" className="palette-input" />
          <CommandEmpty className="palette-empty">Nothing matches.</CommandEmpty>
          <CommandList className="palette-list">
            {notes.length > 0 && (
              <CommandGroup>
                <CommandGroupLabel className="palette-group">Notes</CommandGroupLabel>
                {notes.map((k) => (
                  <CommandItem key={k.id} value={`note:${k.id}`} keywords={[k.text]} className="palette-item">
                    <span className="swatch" data-color={k.color} aria-hidden="true" />
                    <CommandItemText className="palette-text">{k.text}</CommandItemText>
                    <span className="palette-meta">{sourceLabel(k)}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup>
              <CommandGroupLabel className="palette-group">Thread</CommandGroupLabel>
              {LINES.map((l) => (
                <CommandItem key={l.value} value={l.value} keywords={[l.text]} className="palette-item">
                  <CommandItemText className="palette-text">{l.text}</CommandItemText>
                  <span className="palette-meta">{l.meta}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
