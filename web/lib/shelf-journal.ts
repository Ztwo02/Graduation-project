import { changeShelf, readShelf, pendingSchema, type Shelf, type ShelfChange } from "./shelf"
import { del, get, update, type UseStore } from "idb-keyval"

export const shelfKey = "workbench-v1"
const pendingKey = "grad-compass-pending-v1"
const snapshotKey = "grad-compass-session-v1"

// A read-only or blocked IndexedDB must not cause the next page reload to
// silently erase this tab's work. Never replay a whole snapshot over another
// tab's committed edits. Keep it isolated until export or an explicit reset.
export function tabShelf(): Shelf | undefined {
  try {
    const raw = sessionStorage.getItem(snapshotKey)
    return raw ? readShelf(JSON.parse(raw)) : undefined
  } catch {
    return undefined
  }
}
export function storeTabShelf(data?: Shelf) {
  try {
    if (data) sessionStorage.setItem(snapshotKey, JSON.stringify(data))
    else sessionStorage.removeItem(snapshotKey)
    return true
  } catch {
    return false
  }
}
export function recoverPending(base: Shelf) {
  try {
    const raw = sessionStorage.getItem(pendingKey)
    return raw ? pendingSchema.parse(JSON.parse(raw)).reduce(changeShelf, base) : base
  } catch {
    return base
  }
}

// A tab can be reloaded between the asynchronous read and write of an IndexedDB
// transaction. Keep only uncommitted, idempotent operations in this tab.
export function shelfJournal() {
  const waiting = new Set<ShelfChange>()
  function sync() {
    try {
      if (waiting.size) sessionStorage.setItem(pendingKey, JSON.stringify([...waiting]))
      else sessionStorage.removeItem(pendingKey)
      return true
    } catch {
      // Some browsers disallow sessionStorage even when IndexedDB still works.
      return false
    }
  }
  return {
    begin(action: ShelfChange) {
      if (action.type === "reset") waiting.clear()
      waiting.add(action)
      sync()
    },
    complete(action: ShelfChange) {
      if (waiting.delete(action)) sync()
    },
    forget() {
      waiting.clear()
      return sync()
    },
  }
}

export async function loadShelf(db: UseStore, initial: boolean) {
  let raw: string | null = null
  if (initial) {
    try {
      raw = sessionStorage.getItem(pendingKey)
    } catch {
      /* IndexedDB may still be available. */
    }
  }
  if (raw) {
    const pending = pendingSchema.parse(JSON.parse(raw))
    if (pending.length === 1 && pending[0].type === "reset") await del(shelfKey, db)
    else await update(shelfKey, (value) => pending.reduce(changeShelf, readShelf(value)), db)
    // A new action may have been journalled while this transaction ran.
    if (sessionStorage.getItem(pendingKey) === raw) sessionStorage.removeItem(pendingKey)
  }
  return readShelf(await get(shelfKey, db))
}
