"use client"
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
  type ReactNode,
} from "react"
import { useRouter } from "next/navigation"
import { revisionMessages, verifyRevision, type RevisionCheck } from "@/lib/revision"
import { createStore } from "idb-keyval"
import {
  loadShelf,
  shelfJournal,
  eraseShelf,
  persistShelf,
  storeTabShelf,
  tabShelf,
  recoverPending,
} from "@/lib/shelf-journal"
import type { SearchFilters } from "@/lib/match"
import type { Profile } from "@/lib/planner"
import type { Service } from "@/lib/services"
import type { BriefPlan } from "@/lib/brief-plan"
import type { Catalog } from "@/lib/model"
import { emptyShelf, changeShelf, type ShelfChange, type Shelf } from "@/lib/shelf"

type StorageState = "reading" | "local" | "session" | "temporary"
type PlanSeed = { profile: Profile; service?: Service }
type AssistantSeed = {
  focus?: string
  industry?: string
  filters?: Pick<SearchFilters, "field" | "industry" | "level" | "plan">
}
interface PortalState {
  catalog: Catalog
  shelf: Shelf
  change: (action: ShelfChange) => void
  storage: StorageState
  say: (message: string) => void
  starter?: PlanSeed
  setStarter: (seed?: PlanSeed) => void
  plan?: BriefPlan
  setPlan: (value?: BriefPlan) => void
  assistant: AssistantSeed | null
  ask: (seed: AssistantSeed | null) => void
  onlineModel: Service | null
  notice?: string
  verify: () => Promise<boolean>
  revisionIssue?: string
  refresh: () => void
}
const Portal = createContext<PortalState | null>(null)
export function usePortal() {
  const ctx = useContext(Portal)
  if (!ctx) throw Error("缺少展览上下文")
  return ctx
}
export function PortalProvider({
  catalog,
  onlineModel,
  children,
  version,
  live,
}: {
  catalog: Catalog
  onlineModel: Service | null
  children: ReactNode
  version: string
  live: boolean
}) {
  const router = useRouter()
  const [shelf, setShelf] = useState(emptyShelf)
  const [storage, setStorage] = useState<StorageState>("reading")
  const mode = useRef<StorageState>("reading")
  const setMode = useCallback((value: StorageState) => {
    mode.current = value
    setStorage(value)
  }, [])
  const [clearFailed, reportClearFailure] = useState(false)
  const [notification, setNotification] = useState<{ message: string }>()
  const [starter, setStarter] = useState<PlanSeed>()
  const [plan, setPlan] = useState<BriefPlan>()
  const [assistant, ask] = useState<AssistantSeed | null>(null)
  const store = useRef<ReturnType<typeof createStore> | null>(null)
  const [journal] = useState(shelfJournal)
  const last = useRef(shelf)
  const dirty = useRef(0)
  const channel = useRef<BroadcastChannel | null>(null)
  const [revision, setRevision] = useState<{
    version: string
    issue: Exclude<RevisionCheck, "ok">
  }>()
  const revisionIssue = revision?.version === version ? revisionMessages[revision.issue] : undefined
  const stale = useRef<string | null>(null)
  const verify = useCallback(async () => {
    if (stale.current === version) return false
    const status = await verifyRevision(version, live)
    if (status === "changed") stale.current = version
    setRevision((current) => {
      if (current?.version === version && current.issue === "changed") return current
      return status === "ok" ? undefined : { version, issue: status }
    })
    return status === "ok" && stale.current !== version
  }, [version, live])
  function refresh() {
    ask(null)
    setPlan(undefined)
    router.refresh()
    if (revision?.issue === "unknown") void verify()
  }
  useEffect(() => {
    if (!live) return
    function check() {
      if (!document.hidden) void verify()
    }
    document.addEventListener("visibilitychange", check)
    return () => document.removeEventListener("visibilitychange", check)
  }, [verify, live])
  useEffect(() => {
    const pointer = () => {
      document.documentElement.dataset.input = "pointer"
    }
    const keyboard = () => {
      document.documentElement.dataset.input = "keyboard"
    }
    window.addEventListener("pointerdown", pointer, true)
    window.addEventListener("keydown", keyboard, true)
    return () => {
      window.removeEventListener("pointerdown", pointer, true)
      window.removeEventListener("keydown", keyboard, true)
    }
  }, [])
  const temporary = useCallback(
    (data: Shelf) => {
      setShelf((last.current = data))
      const kept = storeTabShelf(data)
      if (kept) journal.forget()
      setMode(kept ? "session" : "temporary")
    },
    [journal, setMode],
  )
  useEffect(() => {
    let mounted = true
    const load = async (initial = false) => {
      const start = dirty.current
      const valid = () =>
        mounted &&
        start === dirty.current &&
        (mode.current === "local" || mode.current === "reading")
      try {
        const db = (store.current ??= createStore("grad-compass", "student"))
        const data = await loadShelf(db, initial)
        if (valid()) {
          setShelf((last.current = data))
          setMode("local")
        }
      } catch {
        if (valid()) temporary(initial ? recoverPending(last.current) : last.current)
      }
    }
    const snapshot = tabShelf()
    if (snapshot) temporary(snapshot)
    else void load(true)
    try {
      channel.current = new BroadcastChannel("grad-compass-shelf")
      channel.current.onmessage = ({ data }) => {
        if (data === "reset") {
          setPlan(undefined)
          setStarter(undefined)
          dirty.current++
          const cleanTab = storeTabShelf()
          const cleanLog = journal.forget()
          reportClearFailure(!cleanTab || !cleanLog)
          setShelf((last.current = emptyShelf()))
          setMode("reading")
          void load()
        } else if (mode.current === "local") void load()
      }
    } catch {
      /* 单一标签页仍可离线保存 */
    }
    return () => {
      mounted = false
      channel.current?.close()
      channel.current = null
    }
  }, [journal, setMode, temporary])
  useEffect(() => {
    if (!notification) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const sync = () => {
      clearTimeout(timer)
      if (!document.hidden) timer = setTimeout(() => setNotification(undefined), 2850)
    }
    sync()
    document.addEventListener("visibilitychange", sync)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", sync)
    }
  }, [notification])
  function say(message: string) {
    setNotification({ message })
  }
  async function reset(serial: number) {
    setMode("reading")
    setNotification(undefined)
    journal.begin({ type: "reset" })
    const cleanTab = storeTabShelf()
    try {
      const db = (store.current ??= createStore("grad-compass", "student"))
      // A failed write (e.g. no more quota) need not prevent a real delete.
      await eraseShelf(db)
    } catch {
      if (dirty.current !== serial) return
      reportClearFailure(true)
      journal.forget()
      temporary(emptyShelf())
      return
    }
    if (dirty.current !== serial) return
    const cleanLog = journal.forget()
    reportClearFailure(!cleanTab || !cleanLog)
    setMode("local")
    if (cleanTab && cleanLog) say("已清空本机工作台")
    channel.current?.postMessage("reset")
  }
  function change(action: ShelfChange) {
    if (mode.current === "reading") return
    const current = last.current
    const next = changeShelf(current, action)
    if (
      action.type === "compare" &&
      action.on &&
      current === next &&
      !current.compared.includes(action.id)
    ) {
      say("最多对比 3 个方向，请先在工作台移除一项")
      return
    }
    if (action.type === "save") say(action.on ? "已加入我的收藏" : "已取消收藏")
    if (action.type === "compare") say(action.on ? "已加入方向对比" : "已移出方向对比")
    if (action.type === "discard") say("已清除这份草稿")
    if (action.type === "reset" || (action.type === "discard" && plan?.id === action.id))
      setPlan(undefined)
    last.current = next
    setShelf(next)
    const serial = ++dirty.current
    if (action.type === "reset") {
      setStarter(undefined)
      void reset(serial)
      return
    }
    if (mode.current !== "local" || !store.current) {
      temporary(next)
      return
    }
    // Apply a single operation in an IndexedDB transaction. Avoid clobbering other tabs.
    const db = store.current
    let stored = next
    journal.begin(action)
    async function commit() {
      try {
        stored = await persistShelf(db, [action])
      } catch {
        if (mode.current === "local") temporary(last.current)
        return
      }
      journal.complete(action)
      if (mode.current !== "local") return
      if (serial === dirty.current && JSON.stringify(next) !== JSON.stringify(stored)) {
        setShelf((last.current = stored))
        if (
          action.type === "implement" &&
          stored.builds[action.key]?.revision !== next.builds[action.key]?.revision
        )
          say("另一页已更新实施资料。请核对最新内容，再保存这处修改。")
      }
      channel.current?.postMessage("sync")
    }
    void commit()
  }
  return (
    <Portal.Provider
      value={{
        catalog,
        onlineModel,
        shelf,
        storage,
        change,
        say,
        starter,
        setStarter,
        plan,
        setPlan,
        assistant,
        ask,
        notice: notification?.message,
        verify,
        refresh,
        revisionIssue,
      }}
    >
      {revisionIssue && !assistant && (
        <div role="alert" className="save-warning">
          {revisionIssue}{" "}
          <button className="text-link" onClick={refresh}>
            刷新作品库
          </button>
        </div>
      )}
      {clearFailed && (
        <div className="save-warning" role="alert">
          无法确认本机记录已清除。共用设备请在浏览器中清除本站数据，并关闭相关标签页。
        </div>
      )}
      {storage === "session" && (
        <div className="save-warning" role="alert">
          浏览器无法保存到长期存储，仅在当前标签页内暂存。关闭前请导出或复制。
        </div>
      )}
      {storage === "temporary" && (
        <div className="save-warning" role="alert">
          浏览器无法保存，内容仅保留在当前页面。离开前请导出或复制。
        </div>
      )}
      {children}
      <div role="status" aria-live="polite" className="toast-area">
        {notification && <span key={notification.message}>{notification.message}</span>}
      </div>
    </Portal.Provider>
  )
}
