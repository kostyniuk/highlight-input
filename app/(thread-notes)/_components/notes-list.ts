import {
  createChange,
  createReorder,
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
  }),
  sync: (options) => (options.order === undefined ? {} : { order: options.order }),
  live: ["moving"],
  api: (context) => {
    const change = createChange(context)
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
      // A list, not a listbox: each note holds buttons, so the drag lives on its own handle.
      attrs: () => ({ role: "list" }),
    }),
    note: slot<{ value: string }>({
      props: { value: "string" },
      attrs: () => ({ role: "listitem" }),
      live: live((state, { key }) => ({ "data-grabbed": state.moving?.key === key ? "" : undefined })),
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
    open: slot<{ value: string }>({
      props: { value: "string" },
      attrs: () => ({ type: "button" }),
      on: {
        keydown: (event, { api, key }) => removeKey(event, () => api.remove(key, event)),
        click: (event, { api, key }) => api.open(key, event),
      },
    }),
    handle: slot<{ value: string }>({
      props: { value: "string" },
      attrs: () => ({ type: "button" }),
      live: live((state, { key }) => ({ "aria-pressed": state.moving?.key === key ? "true" : "false" })),
      on: {
        keydown: (event, { api, key }) => api.reorder.keydown(event, key) || removeKey(event, () => api.remove(key, event)),
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
      },
    }),
  }),
  agent: { actions: ["open", "remove", "move"] },
})

function removeKey(event: KeyboardEvent, remove: () => void) {
  if (event.key !== "Delete" && event.key !== "Backspace") return false
  event.preventDefault()
  remove()
  return true
}

export { notesList, type NotesListOptions }
