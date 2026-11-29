"use client"

import type { TokenInputValue } from "@ui-sdk/react/token-input"
import * as React from "react"
import { flushSync } from "react-dom"
import { findTopics, getCompany } from "../lib/companies"
import { contextFor } from "../lib/context"
import { CompanyLogo, CompanyPill } from "./company-pill"
import { HighlightComposer, type SentContext } from "./highlight-composer"

type Message = { id: number; value: TokenInputValue; context: SentContext }

export function ChatDemo() {
  const [messages, setMessages] = React.useState<Message[]>([])
  const nextId = React.useRef(0)
  const started = messages.length > 0

  return (
    <main className="chat" data-started={started ? "" : undefined}>
      {started && (
        <ol className="chat-log" aria-label="Messages">
          {messages.map((m, i) => (
            <li key={m.id} className="chat-message">
              <div className="chat-bubble">
                <MessageText value={m.value} />
              </div>
              <ContextUsed context={m.context} last={i === messages.length - 1} />
            </li>
          ))}
        </ol>
      )}
      <HighlightComposer
        started={started}
        onSend={(value, context, commit) => {
          const add = () => {
            commit()
            setMessages((prev) => [...prev, { id: nextId.current++, value, context }])
          }
          const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
          if (!document.startViewTransition || reduced) return add()
          document.startViewTransition(() => flushSync(add))
        }}
      />
    </main>
  )
}

function ContextUsed({ context, last }: { context: SentContext; last: boolean }) {
  const companies = context.companyIds.map((id) => getCompany(id)!).filter(Boolean)
  if (!companies.length) return null
  const first = contextFor(companies[0].id)
  const sources = !first
    ? [companies[0].name]
    : first.kind === "live"
      ? [first.name, `${first.stats.meta} from Exa`]
      : [first.name, first.feature.title, `${first.stats.title} ${first.kind === "listed" ? "consensus" : first.stats.label.toLowerCase()}`, first.visual.title]
  return (
    <p className="chat-context" data-last={last ? "" : undefined}>
      <span className="chat-context-logos" aria-hidden="true">
        {companies.map((c) => (
          <CompanyLogo key={c.id} company={c} />
        ))}
      </span>
      <span className="sr-only">Context used: </span>
      <span className="chat-context-text">
        {companies.length > 1 ? `${companies.map((c) => c.name).join(", ")} · ${companies.length * 3} sources` : sources.join(" · ")}
      </span>
    </p>
  )
}

function MessageText({ value }: { value: TokenInputValue }) {
  return value.map((segment, i) => {
    if (typeof segment !== "string") {
      if (segment.type === "command") return <span key={segment.id ?? i} className="command-pill">/{segment.label}</span>
      const company = getCompany(segment.value)
      return company ? <CompanyPill key={segment.id ?? i} company={company} label={segment.label} /> : segment.label
    }
    const parts: React.ReactNode[] = []
    let cursor = 0
    for (const { start, end } of findTopics(segment)) {
      parts.push(segment.slice(cursor, start), <mark key={start} className="topic">{segment.slice(start, end)}</mark>)
      cursor = end
    }
    parts.push(segment.slice(cursor))
    return <React.Fragment key={i}>{parts}</React.Fragment>
  })
}
