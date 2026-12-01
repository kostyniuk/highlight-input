import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { ThemePreferences } from "../_shared/theme"
import "./globals.css"

const sans = Geist({ variable: "--font-geist", subsets: ["latin"] })
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Thread notes",
  description: "Drag any part of a long AI chat into notes, then jump straight back to it",
}

export default function NotesLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`} suppressHydrationWarning>
      <body>
        <ThemePreferences>{children}</ThemePreferences>
        <Analytics />
      </body>
    </html>
  )
}
