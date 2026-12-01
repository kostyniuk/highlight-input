import {
  createChange,
  createReorder,
  createRovingFocus,
  definePrimitive,
  dispatch,
  live,
  type ChangeDetails,
  type ReorderDraft,
} from "@ui-sdk/core"

type NotesListOptions = {
  order?: string[]
  onOrderChange?: (order: string[], details: ChangeDetails<string>) => void
  onOpenNote?: (key: string, details: ChangeDetails<string>) => void
  onRemoveNote?: (key: string, details: ChangeDetails<string>) => void
  labels?: Record<string, string>
}

const notesList = definePrimitive({
  name: "notes-list",
  options: {
    order: "value",
    onOrderChange: "callback",
    onOpenNote: "callback",
    onRemoveNote: "callback",
    labels: "value",
  },
  controlled: ["order"],
  state: (options: NotesListOptions) => ({
    order: options.order ?? ([] as string[]),
    moving: null as ReorderDraft | null,
    focused: null as string | null,
  }),
  sync: (options) => (options.order === undefined ? {} : { order: options.order }),
  live: ["moving"],
  api: (context) => {
    const change = createChange(context)
    const roving = createRovingFocus(context, { slot: "note", key: "focused" })
    const reorder = createReorder(context, {
      slot: "note",
      key: "order",
      draft: "moving",
      set: (value, details) => change("order", value, details),
      preview: true,
      createAutoScroll: { edge: 40, speed: 14 },
      label: (key) => context.options().labels?.[key],
    })
    return {
      roving,
      reorder,
      open: (key: string, event?: Event) => dispatch(context, "onOpenNote", key, { reason: "item-press", event }),
      remove: (key: string, event?: Event) => dispatch(context, "onRemoveNote", key, { reason: "delete-key", event }),
      move: (key: string, index: number) => reorder.move(key, index),
    }
  },
  slots: (slot) => ({
    // ui-sdk's slot takes its props type first; the root has none.
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    root: slot<{}, { order: string[] }>({
      state: (state) => ({ order: state.moving?.order ?? state.order }),
      attrs: () => ({ role: "listbox", "aria-roledescription": "sortable list" }),
    }),
    note: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (state, part) => ({
        role: "option",
        "aria-roledescription": "sortable note",
        tabindex: part.api.roving.tabIndex(state, part),
      }),
      live: live((state, { key }) => ({
        "data-grabbed": state.moving?.key === key ? "" : undefined,
        "aria-selected": state.moving?.key === key ? "true" : "false",
      })),
      on: {
        keydown: (event, { el, api, key }) => {
          if (api.reorder.keydown(event, key)) return
          if (event.key === "Delete" || event.key === "Backspace") {
            event.preventDefault()
            api.remove(key, event)
            return
          }
          if (event.key === "o" || event.key === "O") {
            api.open(key, event)
            return
          }
          api.roving.keydown(event, el!)
        },
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
        click: (event, { api, key }) => {
          if (!event.defaultPrevented) api.open(key, event)
        },
      },
      bind: (el, part) => {
        const cleanups = [part.api.roving.bind(el, part), part.api.reorder.bind(el, part)]
        return () => cleanups.forEach((cleanup) => cleanup())
      },
    }),
  }),
  agent: { actions: ["open", "remove", "move"] },
})

export { notesList, type NotesListOptions }
