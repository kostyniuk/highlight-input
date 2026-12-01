"use client"

import { THREAD } from "./thread-data"
import { MessageView } from "./message-view"
import type { Mark } from "./types"

const THREADS = [
  { group: "Today", items: ["Ship the stock-chat demo", "Exa billing on Vercel", "Caret jumps after a pill"] },
  { group: "Yesterday", items: ["Launch post copy", "OG image for the demo", "Dark mode tokens"] },
  { group: "Last week", items: ["Next 16 caching", "Pill hit area on iOS", "Vitest setup", "Company list format"] },
]

export function ThreadNotes() {
  return (
    <div className="app">
      <nav className="side" aria-label="Chats">
        <button type="button" className="new-chat">
          New chat
        </button>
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
      </nav>

      <div className="main">
        <div className="thread-panel" style={{ flex: 1 }}>
          <div className="thread-area">
            <header className="thread-head">
              <h1>Ship the stock-chat demo</h1>
            </header>
            <div className="thread" tabIndex={-1}>
              <div className="thread-inner">
                {THREAD.map((m) => (
                  <MessageView key={m.id} message={m} marks={EMPTY} />
                ))}
              </div>
            </div>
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
          </div>
        </div>
      </div>
    </div>
  )
}

const EMPTY: Mark[] = []
