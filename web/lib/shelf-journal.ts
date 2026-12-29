import { changeShelf, readShelf, pendingSchema, type Shelf, type ShelfChange } from "./shelf"
import { delMany, getMany, type UseStore } from "idb-keyval"

export const shelfKey = "workbench-v1"
const projectKey = "projects-v1"
const notebookKey = "notebooks-v1"
const designKey = "designs-v1"
const reviewKey = "design-reviews-v1"
const buildKey = "implementations-v1"
const keys = [shelfKey, projectKey, notebookKey, designKey, reviewKey, buildKey]
export const eraseShelf = (db: UseStore) => delMany(keys, db)

function joinShelf(
  legacy: unknown,
  extension: unknown,
  records: unknown,
  designs: unknown,
  designReviews: unknown,
  builds: unknown,
) {
  const base = readShelf(legacy)
  if (extension === undefined)
    extension = { projects: base.projects, openaiAssisted: base.openaiAssisted }
  if (
    !extension ||
    typeof extension !== "object" ||
    !("projects" in extension) ||
    !("openaiAssisted" in extension)
  )
    throw Error("方案数据无效")
  if (
    records !== undefined &&
    (!records || typeof records !== "object" || !("notebooks" in records))
  )
    throw Error("复盘数据无效")
  const shelf = readShelf({
    ...base,
    builds,
    designs,
    designReviews,
    projects: extension.projects,
    openaiAssisted: extension.openaiAssisted,
    notebooks: records?.notebooks,
    recentProject: records && "recentProject" in records ? records.recentProject : undefined,
  })
  // A v0.4 tab can remove a project without knowing about notebooks.
  const ids = new Set(shelf.projects.map((p) => p.key))
  for (const id of Object.keys(shelf.notebooks)) if (!ids.has(id)) delete shelf.notebooks[id]
  if (shelf.recentProject && !ids.has(shelf.recentProject)) delete shelf.recentProject
  // Older tabs may delete a design without knowing about reviews or runs.
  const keys = new Set(shelf.designs.map((b) => b.key))
  for (const id of Object.keys(shelf.designReviews))
    if (!keys.has(id)) delete shelf.designReviews[id]
  for (const id of Object.keys(shelf.builds)) if (!keys.has(id)) delete shelf.builds[id]
  return shelf
}

// Keep workbench-v1 and projects-v1 readable by previous releases. Read and
// write all six keys in order inside a single IndexedDB transaction.
export function persistShelf(db: UseStore, actions: ShelfChange[]): Promise<Shelf> {
  return db(
    "readwrite",
    (store) =>
      new Promise<Shelf>((resolve, reject) => {
        const tx = store.transaction
        const base = store.get(shelfKey)
        const extra = store.get(projectKey)
        const books = store.get(notebookKey)
        const sheets = store.get(designKey)
        const reviews = store.get(reviewKey)
        const buildsRequest = store.get(buildKey)
        let result: Shelf
        tx.oncomplete = () => resolve(result)
        tx.onabort = () => reject(tx.error ?? Error("本机保存失败"))
        buildsRequest.onsuccess = () => {
          try {
            result = actions.reduce(
              changeShelf,
              joinShelf(
                base.result,
                extra.result,
                books.result,
                sheets.result,
                reviews.result,
                buildsRequest.result,
              ),
            )
            const {
              projects,
              openaiAssisted,
              notebooks,
              recentProject,
              designs,
              designReviews,
              builds,
              ...legacy
            } = result
            store.put(legacy, shelfKey)
            store.put({ projects, openaiAssisted }, projectKey)
            if (recentProject || Object.keys(notebooks).length)
              store.put({ notebooks, recentProject }, notebookKey)
            else store.delete(notebookKey)
            if (designs.length) store.put(designs, designKey)
            else store.delete(designKey)
            if (Object.keys(designReviews).length) store.put(designReviews, reviewKey)
            else store.delete(reviewKey)
            if (Object.keys(builds).length) store.put(builds, buildKey)
            else store.delete(buildKey)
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
  const [base, extra, books, designs, reviews, builds] = await getMany<unknown>(keys, db)
  return joinShelf(base, extra, books, designs, reviews, builds)
}
