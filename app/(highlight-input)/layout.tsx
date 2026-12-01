import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { ThemePreferences, ThemeSwitch } from "../_shared/theme";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Highlight input",
  description: "Chat input that highlights company names as you type",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <ThemePreferences>
          {children}
          <ThemeSwitch className="theme-switch" />
        </ThemePreferences>
        <Analytics />
      </body>
    </html>
  );
}
