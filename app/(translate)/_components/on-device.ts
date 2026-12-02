// Chrome's built-in Translator and LanguageDetector APIs (Chrome 138+, desktop).
// TypeScript's DOM types don't include them yet.

export type Availability = "unavailable" | "downloadable" | "downloading" | "available"
type Monitor = { addEventListener(type: "downloadprogress", listener: (e: { loaded: number }) => void): void }
type Pair = { sourceLanguage: string; targetLanguage: string }

export type Translator = {
  translate(text: string): Promise<string>
  translateStreaming?(text: string): ReadableStream<string>
  destroy(): void
}
type TranslatorStatic = {
  availability(pair: Pair): Promise<Availability>
  create(options: Pair & { monitor?: (m: Monitor) => void }): Promise<Translator>
}
export type Detection = { detectedLanguage: string; confidence: number }
export type Detector = { detect(text: string, options?: { signal?: AbortSignal }): Promise<Detection[]> }
type DetectorStatic = {
  availability(): Promise<Availability>
  create(options?: { monitor?: (m: Monitor) => void }): Promise<Detector>
}

const api = () => globalThis as unknown as { Translator?: TranslatorStatic; LanguageDetector?: DetectorStatic }

export const isSupported = () => !!api().Translator && !!api().LanguageDetector

export const detectorAvailability = () => api().LanguageDetector!.availability()

/** Creating a model that isn't installed yet needs a click, so call it from one. */
export const createDetector = (onProgress?: (loaded: number) => void) =>
  api().LanguageDetector!.create({ monitor: (m) => m.addEventListener("downloadprogress", (e) => onProgress?.(e.loaded)) })

export const translatorAvailability = (pair: Pair) => api().Translator!.availability(pair)

const translators = new Map<string, Promise<Translator>>()

/** One translator per language pair. A model download can break translators made before it, so it clears them. */
export function translatorFor(pair: Pair, onProgress?: (loaded: number) => void) {
  const key = `${pair.sourceLanguage}>${pair.targetLanguage}`
  let t = translators.get(key)
  if (!t) {
    let downloaded = false
    t = api().Translator!.create({
      ...pair,
      monitor: (m) =>
        m.addEventListener("downloadprogress", (e) => {
          downloaded = true
          onProgress?.(e.loaded)
        }),
    })
    t.then(
      () => {
        if (!downloaded) return
        for (const [k, other] of translators) if (k !== key) other.then((o) => o.destroy(), () => {})
        for (const k of [...translators.keys()]) if (k !== key) translators.delete(k)
      },
      () => translators.delete(key)
    )
    translators.set(key, t)
  }
  return t
}

/**
 * Streams long text where Chrome supports it; short text comes back in one piece, since it takes a
 * few milliseconds and streaming it would flash a half-translated first chunk on every keystroke.
 */
export async function translate(translator: Translator, text: string, onText: (text: string) => void) {
  if (!translator.translateStreaming || text.length < 1000) return onText(await translator.translate(text))
  let out = ""
  const reader = translator.translateStreaming(text).getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    // Chunks have been cumulative in some Chrome versions and incremental in others.
    out = value.startsWith(out) ? value : out + value
    onText(out)
  }
}
