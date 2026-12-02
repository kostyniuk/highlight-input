import type { Metadata } from "next"
import { Geist } from "next/font/google"
import { ThemePreferences } from "../_shared/theme"
import "./globals.css"

const sans = Geist({ variable: "--font-geist", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "On-device translation",
  description: "Detect a language and translate it in the browser with Chrome's built-in APIs, no server involved",
}

// No analytics here: the page counts its own network requests, and the point is that there are none.
export default function TranslateLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} antialiased`} suppressHydrationWarning>
      <body>
        <ThemePreferences>{children}</ThemePreferences>
      </body>
    </html>
  )
}
