"use client"

import { Tabs, TabsList, TabsTab } from "@ui-sdk/react/tabs"
import { Toolbar, ToolbarButton } from "@ui-sdk/react/toolbar"
import * as React from "react"
import type { Company } from "../lib/companies"
import { findTopics } from "../lib/companies"
import { type CompanyContext, type PromptPart, type StatRow, CONTEXTS, loadContext } from "../lib/context"
import { brandProps, CompanyLogo } from "./company-pill"

export const COMPARE = "compare"

type Props = {
  command?: string
  companies: Company[]
  topics: Set<string>
  latestTopic?: string
  active: string
  onActiveChange: (id: string) => void
  onAction: (prompt: PromptPart[]) => void
  compact?: boolean
}

function useContexts(ids: string[]) {
  const [loaded, setLoaded] = React.useState<Record<string, CompanyContext>>({})
  const key = ids.join(",")
  React.useEffect(() => {
    let live = true
    for (const id of key.split(",").filter(Boolean)) {
      loadContext(id).then((context) => live && setLoaded((prev) => (prev[id] ? prev : { ...prev, [id]: context })))
    }
    return () => {
      live = false
    }
  }, [key])
  return loaded
}

const hasTopic = (topics: Set<string>, list?: string[]) => !!list?.some((t) => topics.has(t.toLowerCase()))

function Marked({ text, topics }: { text: string; topics: Set<string> }) {
  const parts: React.ReactNode[] = []
  let cursor = 0
  for (const { item, start, end } of findTopics(text)) {
    parts.push(text.slice(cursor, start))
    parts.push(
      <mark key={start} className="context-mark" data-on={topics.has(item.toLowerCase()) ? "" : undefined}>
        {text.slice(start, end)}
      </mark>
    )
    cursor = end
  }
  parts.push(text.slice(cursor))
  return parts
}

function Change({ value }: { value: number }) {
  const up = value >= 0
  const text = `${up ? "+" : "−"}${Math.abs(value).toFixed(1)}%`
  return (
    <span data-dir={up ? "up" : "down"} aria-label={`${up ? "up" : "down"} ${Math.abs(value).toFixed(1)} percent`}>
      {text}
    </span>
  )
}

function Row({ row, topics }: { row: StatRow; topics: Set<string> }) {
  if (row.url) {
    return (
      <a className="context-row" data-link="" href={row.url} target="_blank" rel="noreferrer">
        <span className="context-row-label">{row.label}</span>
        <span className="context-row-value">{row.value}</span>
      </a>
    )
  }
  return (
    <div className="context-row" data-on={hasTopic(topics, row.topics) ? "" : undefined}>
      <span>{row.label}</span>
      <span className="context-row-value">
        {row.value} {row.change !== undefined && <Change value={row.change} />}
      </span>
    </div>
  )
}

function Chart({ points, heading }: { points: number[]; heading: string }) {
  const max = Math.max(...points)
  const min = Math.min(...points) * 0.85
  const width = 100 / points.length
  return (
    <div className="context-chart">
      <span className="context-chart-heading">{heading}</span>
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
        {points.map((p, i) => {
          const h = Math.max(4, ((p - min) / (max - min)) * 48)
          return (
            <rect
              key={i}
              x={i * width + width * 0.18}
              y={60 - h}
              width={width * 0.64}
              height={h}
              rx="1.2"
              data-last={i === points.length - 1 ? "" : undefined}
            />
          )
        })}
      </svg>
    </div>
  )
}

function Card({ kind, index, loaded, children, style, ...rest }: { kind: string; index: number; loaded: boolean; children?: React.ReactNode } & React.HTMLAttributes<HTMLElement>) {
  return (
    <article
      {...rest}
      className="context-card"
      data-card={kind}
      data-loaded={loaded ? "" : undefined}
      style={{ "--i": index, ...style } as React.CSSProperties}
    >
      <div className="context-skeleton" aria-hidden="true" />
      {loaded && <div className="context-content">{children}</div>}
    </article>
  )
}

function CompanyCards({ company, context, topics, latestTopic, compact, command }: { company: Company; context?: CompanyContext; topics: Set<string>; latestTopic?: string; compact?: boolean; command?: string }) {
  const loaded = !!context
  const line = context && latestTopic ? context.feature.topicLines?.[latestTopic] : undefined
  const summary = line ?? context?.feature.summary ?? ""
  return (
    <div className="context-cards">
      <Card kind="feature" index={0} loaded={loaded} data-on={command === "summarize" || command === "mentions" ? "" : undefined}>
        {context && (
          <>
            <h3 className="context-label">{context.feature.label}</h3>
            <div className="context-title">{context.feature.title}</div>
            <div className="context-meta">{context.feature.meta}</div>
            <p className="context-summary" key={line ? latestTopic : "summary"}>
              <Marked text={summary} topics={topics} />
            </p>
          </>
        )}
      </Card>
      {!compact && (
        <>
          <Card kind="stats" index={1} loaded={loaded} data-on={command === "consensus" ? "" : undefined}>
            {context && (
              <>
                <h3 className="context-label">{context.stats.label}</h3>
                <div className="context-title">{context.stats.title}</div>
                <div className="context-meta context-meta-gap">{context.stats.meta}</div>
                {context.stats.rows.map((row) => (
                  <Row key={row.label} row={row} topics={topics} />
                ))}
              </>
            )}
          </Card>
          <Card
            kind="visual"
            index={2}
            loaded={loaded}
            data-on={context && hasTopic(topics, context.visual.topics) ? "" : undefined}
            {...brandProps(company)}
          >
            {context && (
              <>
                <div className="context-visual">
                  {context.visual.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote slide image in a mock
                    <img src={context.visual.image} alt={`${context.visual.title} slide`} />
                  ) : (
                    context.visual.chart && <Chart {...context.visual.chart} />
                  )}
                </div>
                <div className="context-caption">
                  <h3 className="context-title context-title-sm">{context.visual.title}</h3>
                  <div className="context-meta">{context.visual.meta}</div>
                </div>
              </>
            )}
          </Card>
        </>
      )}
    </div>
  )
}

// Sample numbers: Exa has news, not consensus estimates.
function CompareCard({ companies, contexts }: { companies: Company[]; contexts: Record<string, CompanyContext> }) {
  const ready = companies.every((c) => contexts[c.id])
  const first = contexts[companies[0].id]
  return (
    <div className="context-cards">
      <Card kind="compare" index={0} loaded={ready}>
        {ready && first && (
          <>
            <h3 className="context-label">Compare · next report consensus</h3>
            <table className="context-compare">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Metric</span>
                  </th>
                  {companies.map((c) => (
                    <th key={c.id} scope="col">
                      <CompanyLogo company={c} /> {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {first.stats.rows.map((row, i) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label.replace(" est.", "")}</th>
                    {companies.map((c) => {
                      const r = contexts[c.id].stats.rows[i]
                      return (
                        <td key={c.id}>
                          {r.value} {r.change !== undefined && <Change value={r.change} />}
                        </td>
                      )
                    })}
                  </tr>
                ))}
                <tr>
                  <th scope="row">Reports</th>
                  {companies.map((c) => (
                    <td key={c.id}>{contexts[c.id].stats.meta.split(" · ")[0]}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </>
        )}
      </Card>
    </div>
  )
}

function actionsFor(context: CompanyContext | undefined, companies: Company[], topics: Set<string>, latestTopic?: string) {
  const actions: { label: string; prompt: PromptPart[] }[] = []
  const listed = companies.filter((c) => CONTEXTS[c.id]?.kind === "listed")
  if (listed.length >= 2) {
    const [a, b] = listed
    const topic = latestTopic ?? "margins"
    actions.push({ label: `Compare ${a.name} vs ${b.name}`, prompt: [{ command: "compare" }, " ", { company: a.id }, " vs ", { company: b.id }, ` on ${topic}`] })
  }
  if (context) {
    const ranked = [...context.actions].sort((x, y) => Number(hasTopic(topics, y.topics)) - Number(hasTopic(topics, x.topics)))
    actions.push(...ranked)
  }
  return actions.slice(0, 4)
}

export function ContextPanel({ command, companies, topics, latestTopic, active, onActiveChange, onAction, compact }: Props) {
  const contexts = useContexts(companies.map((c) => c.id))
  const listed = companies.filter((c) => CONTEXTS[c.id]?.kind === "listed")
  const canCompare = listed.length >= 2 && listed.length <= 3
  const activeCompany = companies.find((c) => c.id === active) ?? companies.at(-1)!
  const showingCompare = active === COMPARE && canCompare
  const context = contexts[activeCompany.id]
  const loading = !showingCompare && !context
  const headingId = React.useId()
  const actions = actionsFor(showingCompare ? undefined : context, companies, topics, latestTopic)

  return (
    <section className="context-panel" aria-labelledby={headingId} aria-busy={loading}>
      <div className="context-head">
        <h2 id={headingId} className="sr-only">
          Context for {companies.map((c) => c.name).join(", ")}
        </h2>
        {companies.length === 1 ? (
          <div className="context-identity" aria-hidden="true">
            <CompanyLogo company={activeCompany} />
            <span className="context-name">{context?.name ?? CONTEXTS[activeCompany.id]?.name ?? activeCompany.name}</span>
            <span className="context-badge">{CONTEXTS[activeCompany.id]?.badge ?? activeCompany.tickers?.[0]}</span>
          </div>
        ) : (
          <Tabs value={showingCompare ? COMPARE : activeCompany.id} onValueChange={(v) => v && onActiveChange(v)} activation="automatic">
            <TabsList aria-label="Detected companies" className="context-tabs" data-many={companies.length >= 4 ? "" : undefined}>
              {companies.map((c) => (
                <TabsTab key={c.id} value={c.id} aria-label={c.name}>
                  <CompanyLogo company={c} />
                  <span className="context-tab-label">{c.name}</span>
                </TabsTab>
              ))}
              {canCompare && (
                <TabsTab value={COMPARE}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M8 3v18M16 3v18M3 8h5M16 16h5" />
                  </svg>
                  Compare
                </TabsTab>
              )}
            </TabsList>
          </Tabs>
        )}
      </div>

      {showingCompare ? (
        <CompareCard companies={listed} contexts={CONTEXTS} />
      ) : (
        <CompanyCards key={activeCompany.id} company={activeCompany} context={context} topics={topics} latestTopic={latestTopic} compact={compact} command={command} />
      )}

      {actions.length > 0 && !loading && (
        <Toolbar className="context-chips" aria-label="Suggested questions">
          {actions.map((action, i) => (
            <ToolbarButton key={action.label} className="context-chip" style={{ "--i": i } as React.CSSProperties} onClick={() => onAction(action.prompt)}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" />
              </svg>
              {action.label}
            </ToolbarButton>
          ))}
        </Toolbar>
      )}
      {/* Decided by the tab, not the loaded context, so live news never says "Sample data" while it loads. */}
      <p className="context-note">{showingCompare ? "Sample data" : (context?.note ?? "Live news from Exa")}</p>
    </section>
  )
}
