import { describe, expect, test } from "vitest"
import { findIssues, languages, parse, translateCarefully, type Block } from "./pipeline"
import type { Detection } from "./on-device"

// A stand-in detector: each test says what it "detects" for a given text.
const detector = (table: Record<string, Detection[]>) => async (text: string) => table[text] ?? [{ detectedLanguage: "en", confidence: 0.99 }]
const d = (lang: string, confidence: number): Detection[] => [{ detectedLanguage: lang, confidence }]
const text = (b: Block) => b.spans.map((s) => s.text).join("")

describe("parse", () => {
  test("splits headings, paragraphs, list items and lone links", () => {
    const blocks = parse("# Title\n\nOne line\nand more\n\n- a\n- [b](https://x.example)\n\n[Go](https://y.example)")
    expect(blocks.map((b) => b.kind)).toEqual(["heading", "para", "item", "item", "button"])
    expect(text(blocks[1])).toBe("One line and more")
    expect(blocks[3].spans[0]).toEqual({ text: "b", href: "https://x.example" })
  })
})

describe("languages", () => {
  test("kana means Japanese, and Chinese characters follow it when kana is elsewhere", async () => {
    const blocks = parse("星野精密\n\nこんにちは")
    expect(await languages(blocks, detector({}), "en")).toEqual(["ja", "ja"])
  })

  test("Chinese characters alone mean Chinese", async () => {
    expect(await languages(parse("星野精密"), detector({}), "en")).toEqual(["zh"])
  })

  test("Hangul means Korean", async () => {
    expect(await languages(parse("안녕하세요"), detector({}), "en")).toEqual(["ko"])
  })

  test("Scandinavian blocks follow the main Scandinavian language", async () => {
    const sv = "Vi har flyttat mötet till fredag klockan tio i morgon."
    const no = "Vi sees på fredag."
    const blocks = parse(`${sv}\n\n${no}`)
    expect(await languages(blocks, detector({ [sv]: d("sv", 0.99), [no]: d("no", 0.7) }), "en")).toEqual(["sv", "sv"])
  })

  test("a short unsure block takes the likeliest language the text already uses", async () => {
    const es = "Su pedido fue enviado por Transportes Albarrán esta mañana."
    const blocks = parse(`${es}\n\n[Ver pedido](https://x.example)`)
    const table = { [es]: d("es", 0.98), "Ver pedido": [{ detectedLanguage: "pt", confidence: 0.5 }, { detectedLanguage: "es", confidence: 0.4 }] }
    expect(await languages(blocks, detector(table), "en")).toEqual(["es", "es"])
  })

  test("Latin text the detector isn't sure about counts as English", async () => {
    const t = "Release notes for the next build of the app"
    expect(await languages(parse(t), detector({ [t]: d("fr", 0.4) }), "en")).toEqual(["en"])
  })
})

describe("translateCarefully", () => {
  const es = "Escriba a ana@acme.example o visite https://acme.example/ayuda, dijo Hoshino."

  test("leaves English word for word", async () => {
    const calls: string[] = []
    const out = await translateCarefully("The invoice is attached.", { names: [], target: "en", detect: detector({}), translate: async (t) => (calls.push(t), t) })
    expect(calls).toEqual([])
    expect(out[0].spans).toEqual([{ text: "The invoice is attached.", kept: "english" }])
  })

  test("masks URLs, email addresses and names, then puts them back", async () => {
    const seen: string[] = []
    const out = await translateCarefully(es, {
      names: ["hoshino"],
      target: "en",
      detect: detector({ [es]: d("es", 0.99) }),
      translate: async (t) => (seen.push(t), t.replace("Escriba a", "Write to").replace("o visite", "or visit").replace("dijo", "said")),
    })
    expect(seen).toEqual(["Escriba a [U1] o visite [U2], dijo [N3]."])
    expect(text(out[0])).toBe("Write to ana@acme.example or visit https://acme.example/ayuda, said Hoshino.")
    expect(out[0].spans.filter((s) => s.kept).map((s) => s.kept)).toEqual(["email", "url", "name"])
  })

  test("names match any casing and a possessive", async () => {
    const t = "Las cajas de HOSHINO's llegan el lunes por la mañana."
    const out = await translateCarefully(t, { names: ["Hoshino"], target: "en", detect: detector({ [t]: d("es", 0.99) }), translate: async (x) => x })
    expect(out[0].spans.find((s) => s.kept === "name")?.text).toBe("HOSHINO's")
  })

  test("translates in pieces when the model loses a placeholder", async () => {
    const calls: string[] = []
    const out = await translateCarefully(es, {
      names: ["Hoshino"],
      target: "en",
      detect: detector({ [es]: d("es", 0.99) }),
      translate: async (t) => {
        calls.push(t)
        return t.includes("[U1]") ? "Write to someone or visit the help page, said Hoshino." : t.toUpperCase()
      },
    })
    expect(calls.slice(1)).toEqual(["Escriba a", "o visite", ", dijo"].map((s) => s.trim()))
    expect(text(out[0])).toBe("ESCRIBA A ana@acme.example O VISITE https://acme.example/ayuda, DIJO Hoshino.")
  })

  test("keeps a link's target and translates only its text", async () => {
    const t = "Contacto: [nuestro equipo de soporte](https://acme.example/equipo)"
    const out = await translateCarefully(t, {
      names: [],
      target: "en",
      detect: detector({ [t.replace(/\[([^\]]+)\]\([^)]+\)/, "$1")]: d("es", 0.99) }),
      translate: async (x) => x.replace("Contacto", "Contact").replace("nuestro equipo de soporte", "our support team"),
    })
    expect(out[0].spans).toEqual([{ text: "Contact: " }, { text: "our support team", href: "https://acme.example/equipo", kept: "link" }])
  })
})

describe("findIssues", () => {
  test("flags renamed names, untranslated sentences and merged blocks, and nothing in a clean result", async () => {
    const input = "# Hola de Nordvik\n\nLlega el lunes. Saludos de Lucía Ferrer."
    const opts = { names: ["Nordvik", "Lucía Ferrer"], target: "en", detect: detector({ "Llega el lunes.": d("es", 0.95) }) }
    const bad = await findIssues(input, parse("# Hello from NORDVIK Llega el lunes. Greetings from Lucía ferrer."), opts)
    expect(bad.issues.map((i) => i.text)).toEqual(["Nordvik renamed", "Lucía Ferrer renamed", "Spanish left untranslated", "2 segments run into 1"])
    expect(bad.blocks[0].spans.filter((s) => s.issue).map((s) => s.text)).toEqual(["NORDVIK", "Llega el lunes.", "Lucía ferrer"])
    const good = await findIssues(input, parse("# Hello from Nordvik\n\nIt arrives on Monday. Greetings from Lucía Ferrer."), opts)
    expect(good.issues).toEqual([])
  })
})
