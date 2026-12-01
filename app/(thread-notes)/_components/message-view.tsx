"use client"

import { Fragment, memo } from "react"
import type { Message } from "./thread-data"
import { findTokens, pieces, type Token } from "./tokens"
import type { Mark } from "./types"
import { WidgetView } from "./widgets"

function MessageViewImpl({ message, marks }: { message: Message; marks: Mark[] }) {
  const user = message.role === "user"
  return (
    <article className="msg" data-role={message.role} data-msg={message.id} id={message.id}>
      <div className="msg-body">
        <Widgets message={message} after={-1} />
        {message.blocks.map((block, i) => {
          const ranges = marks.filter((m) => m.block === i)
          if (block.type === "code") {
            return (
              <Fragment key={i}>
                <div className="code">
                  <div className="code-head">
                    <span>{isShell(block.text) ? "Terminal" : "Code"}</span>
                    <button type="button" className="code-copy" onClick={() => navigator.clipboard?.writeText(block.text).catch(() => {})}>
                      Copy
                    </button>
                  </div>
                  <pre data-block={`${message.id}:${i}`}>
                    <Pieces text={block.text} tokens={[]} marks={ranges} />
                  </pre>
                </div>
                <Widgets message={message} after={i} />
              </Fragment>
            )
          }
          return (
            <Fragment key={i}>
              <p data-block={`${message.id}:${i}`}>
                <Pieces text={block.text} tokens={user ? [] : findTokens(block.text)} marks={ranges} />
              </p>
              <Widgets message={message} after={i} />
            </Fragment>
          )
        })}
      </div>
      {!user && (
        <div className="msg-actions" aria-hidden="true">
          <span className="act act-copy" />
          <span className="act act-up" />
          <span className="act act-down" />
          <span className="act act-retry" />
        </div>
      )}
    </article>
  )
}

function Widgets({ message, after }: { message: Message; after: number }) {
  return message.widgets.filter((w) => w.after === after).map((w, i) => <WidgetView key={i} widget={w.widget} />)
}

const isShell = (code: string) => code.split("\n").every((line) => /^(npm|npx|vercel|git|cd|curl)\b/.test(line.trim()))

function Pieces({ text, tokens, marks }: { text: string; tokens: Token[]; marks: Mark[] }) {
  return pieces(text, tokens, marks).map((p) => {
    const content = text.slice(p.start, p.end)
    let node: React.ReactNode = content
    if (p.token && (p.token.kind === "path" || p.token.kind === "command")) node = <code className="ic">{content}</code>
    else if (p.token?.kind === "link") node = <span className="link">{content}</span>
    if (p.kept.length) {
      const top = marks.find((m) => m.id === p.kept[p.kept.length - 1])!
      node = (
        <mark className="kept" data-kept={p.kept.join(" ")} data-color={top.color}>
          {node}
        </mark>
      )
    }
    return <span key={p.start}>{node}</span>
  })
}

export const MessageView = memo(MessageViewImpl)
