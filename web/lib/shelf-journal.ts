import { changeShelf, readShelf, pendingSchema, type Shelf, type ShelfChange } from "./shelf"
import { delMany, getMany, type UseStore } from "idb-keyval"

export const shelfKey = "workbench-v1"
const projectKey = "projects-v1"
const keys = [shelfKey, projectKey]
export const eraseShelf = (db: UseStore) => delMany(keys, db)

function joinShelf(legacy: unknown, extension: unknown) {
  const base = readShelf(legacy)
  if (extension === undefined) return base
  if (
    !extension ||
    typeof extension !== "object" ||
    !("projects" in extension) ||
    !("openaiAssisted" in extension)
  )
    throw Error("方案数据无效")
  return readShelf({
    ...base,
    projects: extension.projects,
    openaiAssisted: extension.openaiAssisted,
  })
}

// Keep the original workbench-v1 object readable by v0.3.0. Read and write both
// keys inside one transaction so another tab can never receive a partial change.
export function persistShelf(db: UseStore, actions: ShelfChange[]): Promise<Shelf> {
  return db(
    "readwrite",
    (store) =>
      new Promise<Shelf>((resolve, reject) => {
        const tx = store.transaction
        const base = store.get(shelfKey)
        const extra = store.get(projectKey)
        let result: Shelf
        tx.oncomplete = () => resolve(result)
        tx.onabort = () => reject(tx.error ?? Error("本机保存失败"))
        extra.onsuccess = () => {
          try {
            result = actions.reduce(changeShelf, joinShelf(base.result, extra.result))
            const { projects, openaiAssisted, ...legacy } = result
            store.put(legacy, shelfKey)
            store.put({ projects, openaiAssisted }, projectKey)
          } catch (err) {
            tx.abort()
            reject(err)
          }
        }
      }),
  )
}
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
    if (pending.length === 1 && pending[0].type === "reset") await eraseShelf(db)
    else await persistShelf(db, pending)
    // A new action may have been journalled while this transaction ran.
    if (sessionStorage.getItem(pendingKey) === raw) sessionStorage.removeItem(pendingKey)
  }
  const [base, extra] = await getMany<unknown>(keys, db)
  return joinShelf(base, extra)
}
