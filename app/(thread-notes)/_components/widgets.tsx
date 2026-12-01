"use client"

import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible"
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from "@ui-sdk/react/meter"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs"
import { Timeline, TimelineConnector, TimelineDescription, TimelineItem, TimelineMarker, TimelineTime, TimelineTitle } from "@ui-sdk/react/timeline"
import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/react/tree"
import {
  Waterfall,
  WaterfallAxis,
  WaterfallBar,
  WaterfallColumnHeader,
  WaterfallHeaderRow,
  WaterfallMark,
  WaterfallRow,
  WaterfallRowHeader,
  type WaterfallData,
} from "@ui-sdk/react/waterfall"

export type FileNode = { name: string; note?: string; children?: FileNode[] }

export type Widget =
  | { type: "thinking"; seconds: number; text: string }
  | { type: "tabs"; label: string; tabs: { label: string; text: string; code?: boolean }[] }
  | { type: "table"; caption: string; columns: string[]; rows: string[][]; numeric?: number[] }
  | { type: "meter"; label: string; value: number; max: number; unit: string; note?: string }
  | { type: "bars"; label: string; unit: string; items: { label: string; value: number }[] }
  | { type: "waterfall"; label: string; items: WaterfallData; mark?: { time: number; label: string } }
  | { type: "timeline"; label: string; events: { title: string; time: string; dateTime: string; text: string }[] }
  | { type: "files"; label: string; files: FileNode[] }

export function WidgetView({ widget }: { widget: Widget }) {
  switch (widget.type) {
    case "thinking":
      return (
        <Collapsible className="w-thinking">
          <CollapsibleTrigger className="w-thinking-trigger">
            Thought for {widget.seconds}s
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </CollapsibleTrigger>
          <CollapsiblePanel className="w-thinking-panel">{widget.text}</CollapsiblePanel>
        </Collapsible>
      )
    case "tabs":
      return (
        <Tabs className="w-tabs" defaultValue="0">
          <TabsList aria-label={widget.label} className="w-tabs-list">
            {widget.tabs.map((t, i) => (
              <TabsTab key={t.label} value={String(i)} className="w-tab">
                {t.label}
              </TabsTab>
            ))}
          </TabsList>
          {widget.tabs.map((t, i) => (
            <TabsPanel key={t.label} value={String(i)} className="w-tabs-panel">
              {t.code ? <pre className="w-code">{t.text}</pre> : <p className="w-steps">{t.text}</p>}
            </TabsPanel>
          ))}
        </Tabs>
      )
    case "table":
      return (
        <div className="w-table-wrap">
          <table className="w-table">
            <caption>{widget.caption}</caption>
            <thead>
              <tr>
                {widget.columns.map((c, i) => (
                  <th key={c} scope="col" data-numeric={widget.numeric?.includes(i) ? "" : undefined}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {widget.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) =>
                    i === 0 ? (
                      <th key={i} scope="row">
                        {cell}
                      </th>
                    ) : (
                      <td key={i} data-numeric={widget.numeric?.includes(i) ? "" : undefined}>
                        {cell}
                      </td>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case "meter":
      return (
        <Meter className="w-meter" value={widget.value} max={widget.max} format={(v) => `${v.toLocaleString("en")} of ${widget.max.toLocaleString("en")} ${widget.unit}`}>
          <div className="w-meter-head">
            <MeterLabel className="w-meter-label">{widget.label}</MeterLabel>
            <MeterValue className="w-meter-value" />
          </div>
          <MeterTrack className="w-meter-track">
            <MeterIndicator className="w-meter-fill" />
          </MeterTrack>
          {widget.note && <p className="w-meter-note">{widget.note}</p>}
        </Meter>
      )
    case "bars": {
      const max = Math.max(...widget.items.map((i) => i.value))
      return (
        <figure className="w-bars">
          <figcaption className="w-caption">{widget.label}</figcaption>
          {widget.items.map((item) => (
            <Meter key={item.label} className="w-bar" value={item.value} max={max} format={(v) => `${v} ${widget.unit}`}>
              <MeterLabel className="w-bar-label">{item.label}</MeterLabel>
              <MeterTrack className="w-bar-track">
                <MeterIndicator className="w-bar-fill" />
              </MeterTrack>
              <MeterValue className="w-bar-value" />
            </Meter>
          ))}
        </figure>
      )
    }
    case "waterfall":
      return (
        <figure className="w-waterfall">
          <figcaption className="w-caption">{widget.label}</figcaption>
          <Waterfall aria-label={widget.label} items={widget.items} format={{ style: "unit", unit: "millisecond", unitDisplay: "narrow" }}>
            <WaterfallHeaderRow className="w-wf-head">
              <WaterfallColumnHeader className="w-wf-col">Step</WaterfallColumnHeader>
              <WaterfallColumnHeader className="w-wf-col w-wf-axis-col">
                <WaterfallAxis maxTicks={5} className="w-wf-axis" />
                {widget.mark && (
                  <WaterfallMark time={widget.mark.time} className="w-wf-mark">
                    {widget.mark.label}
                  </WaterfallMark>
                )}
              </WaterfallColumnHeader>
            </WaterfallHeaderRow>
            {widget.items.map((item) => (
              <WaterfallRow key={item.value} value={item.value} className="w-wf-row">
                <WaterfallRowHeader className="w-wf-label">{item.label}</WaterfallRowHeader>
                <WaterfallBar className="w-wf-bar" />
              </WaterfallRow>
            ))}
          </Waterfall>
        </figure>
      )
    case "timeline":
      return (
        <Timeline aria-label={widget.label} className="w-timeline">
          {widget.events.map((e) => (
            <TimelineItem key={e.title} className="w-tl-item">
              <TimelineMarker className="w-tl-marker" />
              <TimelineConnector className="w-tl-line" />
              <TimelineTitle className="w-tl-title">{e.title}</TimelineTitle>
              <TimelineTime dateTime={e.dateTime} className="w-tl-time">
                {e.time}
              </TimelineTime>
              <TimelineDescription className="w-tl-text">{e.text}</TimelineDescription>
            </TimelineItem>
          ))}
        </Timeline>
      )
    case "files":
      return (
        <Tree aria-label={widget.label} className="w-tree" defaultExpanded={folders(widget.files)}>
          <FileItems files={widget.files} path="" />
        </Tree>
      )
  }
}

function folders(files: FileNode[], path = ""): string[] {
  return files.flatMap((f) => (f.children ? [path + f.name, ...folders(f.children, `${path}${f.name}/`)] : []))
}

function FileItems({ files, path }: { files: FileNode[]; path: string }) {
  return files.map((f) => (
    <TreeItem key={path + f.name} value={path + f.name} className="w-tree-item">
      <TreeItemLabel className="w-tree-label">
        {f.children ? (
          <TreeItemIndicator className="w-tree-indicator">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </TreeItemIndicator>
        ) : (
          <span className="w-tree-spacer" aria-hidden="true" />
        )}
        <span className="w-tree-name">{f.name}</span>
        {f.note && <span className="w-tree-note">{f.note}</span>}
      </TreeItemLabel>
      {f.children && (
        <TreeGroup className="w-tree-group">
          <FileItems files={f.children} path={`${path}${f.name}/`} />
        </TreeGroup>
      )}
    </TreeItem>
  ))
}
