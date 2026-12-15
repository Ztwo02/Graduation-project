import { changeShelf, readShelf, pendingSchema, type ShelfChange } from "./shelf"
import { get, update, type UseStore } from "idb-keyval"

export const shelfKey = "workbench-v1"
const pendingKey = "grad-compass-pending-v1"

// A tab can be reloaded between the asynchronous read and write of an IndexedDB
// transaction. Keep only uncommitted, idempotent operations in this tab.
export function shelfJournal() {
  const waiting = new Set<ShelfChange>()
  function sync() {
    try {
      if (waiting.size) sessionStorage.setItem(pendingKey, JSON.stringify([...waiting]))
      else sessionStorage.removeItem(pendingKey)
    } catch {
      // Some browsers disallow sessionStorage even when IndexedDB still works.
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
      sync()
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
    await update(shelfKey, (value) => pending.reduce(changeShelf, readShelf(value)), db)
    // A new action may have been journalled while this transaction ran.
    if (sessionStorage.getItem(pendingKey) === raw) sessionStorage.removeItem(pendingKey)
  }
  return readShelf(await get(shelfKey, db))
}
