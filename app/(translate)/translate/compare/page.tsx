import type { Metadata } from "next"
import { CompareDemo } from "../../_components/compare"

export const metadata: Metadata = {
  title: "Translate mixed text",
  description: "Chrome's on-device Translator, plain and with segmenting and masking around it, side by side",
}

export default function Page() {
  return <CompareDemo />
}
