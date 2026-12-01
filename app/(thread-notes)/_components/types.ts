export type Part = { msgId: string; block: number; start: number; end: number }

export type Note = {
  id: string
  msgId: string
  parts: Part[]
  text: string
  color: number
  floating?: boolean
}

export type Mark = { id: string; block: number; start: number; end: number; color: number }

export const NOTE_COLORS = 6
