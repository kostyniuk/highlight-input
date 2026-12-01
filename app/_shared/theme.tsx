"use client"

import { Preferences, usePreference } from "@ui-sdk/react/preferences"
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import { colorScheme } from "./color-scheme"

type Scheme = "system" | "light" | "dark"

/** Applies the saved colour scheme to <html> before the first paint. Render once per root layout. */
export function ThemePreferences({ children }: { children: React.ReactNode }) {
  return <Preferences preferences={[colorScheme]}>{children}</Preferences>
}

const OPTIONS: { value: Scheme; label: string; icon: React.ReactNode }[] = [
  { value: "system", label: "System", icon: <path d="M3 5h18v11H3zM8 20h8M12 16v4" /> },
  { value: "light", label: "Light", icon: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></> },
  { value: "dark", label: "Dark", icon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /> },
]

export function ThemeSwitch({ className }: { className?: string }) {
  const { value } = usePreference(colorScheme)
  return (
    <SegmentedControl
      className={className}
      aria-label="Theme"
      value={value}
      onValueChange={(next, details) => {
        if (next) colorScheme.set(next as Scheme, { reason: details.reason, event: details.event })
      }}
    >
      <SegmentedControlIndicator className="theme-indicator" />
      {OPTIONS.map((o) => (
        <SegmentedControlItem key={o.value} value={o.value} aria-label={o.label} title={o.label} className="theme-item">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {o.icon}
          </svg>
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}
