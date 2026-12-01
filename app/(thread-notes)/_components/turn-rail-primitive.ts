import { createChange, createPreview, createRovingFocus, definePrimitive, live, type ChangeDetails } from "@ui-sdk/core"

// Turn keys are their index as a string, so the hover magnifier can measure distance.
type TurnRailOptions = {
  value?: string | null
  onValueChange?: (value: string, details: ChangeDetails<string>) => void
  onPreviewChange?: (value: string | null, details: ChangeDetails<string>) => void
  labels?: Record<string, string>
}

const distance = (preview: string | null, key: string) => (preview === null ? null : Math.min(3, Math.abs(Number(preview) - Number(key))))

const turnRail = definePrimitive({
  name: "turn-rail",
  options: { value: "string", onValueChange: "callback", onPreviewChange: "callback", labels: "value" },
  controlled: ["value"],
  state: (options: TurnRailOptions) => ({
    value: options.value ?? null,
    preview: null as string | null,
    focused: null as string | null,
  }),
  sync: (options) => (options.value === undefined ? {} : { value: options.value }),
  live: ["preview"],
  api: (context) => {
    const change = createChange(context)
    const roving = createRovingFocus(context, { slot: "turn", key: "focused" })
    const preview = createPreview(context, {
      key: "preview",
      slot: "turn",
      value: () => context.store.get().value,
      set: (value, details) => change("preview", value, details),
      choose: (key, details) => change("value", key, details),
      label: (key) => context.options().labels?.[key] ?? `Turn ${Number(key) + 1}`,
    })
    return { roving, preview, go: (key: string) => preview.choose(key) }
  },
  slots: (slot) => ({
    root: slot({
      attrs: () => ({ role: "group" }),
      on: {
        pointerleave: (event, { api }) => {
          if (!api.preview.dragging()) api.preview.clear({ reason: "item-hover", event })
        },
      },
    }),
    turn: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (state, part) => ({
        type: "button",
        tabindex: part.api.roving.tabIndex(state, part),
        "aria-current": state.value === part.key ? "true" : undefined,
      }),
      live: live((state, { key }) => {
        const d = distance(state.preview, key)
        return { "data-d": d === null ? undefined : String(d), "data-active": d === 0 ? "" : undefined }
      }),
      on: {
        pointerenter: (event, { api, key }) => {
          if (!api.preview.dragging()) api.preview.show(key, { reason: "item-hover", event })
        },
        pointerdown: (event, { el, api, key }) => api.preview.pointerdown(event, key, el!.parentElement!),
        keydown: (event, { el, api, key }) => {
          if (api.preview.keydown(event, key)) return
          const moved = api.roving.keydown(event, el!)
          if (moved) api.preview.show(moved.key, { reason: "list-navigation", event })
        },
        focusout: (event, { el, api }) => {
          if (api.preview.dragging() || el?.parentElement?.contains(event.relatedTarget as Node)) return
          api.preview.clear({ reason: "focus-out", event })
        },
      },
      bind: (el, part) => part.api.roving.bind(el, part),
    }),
  }),
  agent: { actions: ["go"] },
})

export { turnRail, type TurnRailOptions }
