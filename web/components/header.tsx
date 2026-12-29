"use client"
import Link from "next/link"
import { useState, useEffect, useRef } from "react"
import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { Search, Menu, Bookmark, ArrowRight, ArrowUpRight } from "lucide-react"
import { usePortal } from "./portal"
import { returnToDirections } from "./cs-navigation"
import { Dialog, AskButton, Cover } from "./common"
import { explore } from "@/lib/match"
import { sectors, type Sector, attribution, pathHref } from "@/lib/model"

const nav = [
  { href: "/", name: "作品展" },
  { href: "/desk?tab=cs", name: "计算机毕设" },
  { href: "/industries", name: "行业探索" },
  { href: "/guide", name: "选题指南" },
  { href: "/desk", name: "选题工作台" },
]
function SearchPanel({ close }: { close: () => void }) {
  const params = useSearchParams()
  const [q, setQ] = useState(params.get("q") ?? "")
  const { catalog } = usePortal()
  const router = useRouter()
  const ref = useRef<HTMLInputElement>(null)
  const results = explore(catalog, { q })
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  return (
    <Dialog title="搜索作品" onClose={close} styleName="search-panel">
      <form
        id="search-all"
        onSubmit={(e) => {
          e.preventDefault()
          close()
          router.push("/" + (q.trim() ? "?q=" + encodeURIComponent(q.trim()) : "") + "#exhibits")
        }}
      >
        <Search size={22} />
        <input
          type="search"
          ref={ref}
          maxLength={80}
          placeholder="作品名、作者、学校或关键词"
          aria-label="搜索全部作品"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn primary" aria-label="确认搜索">
          <ArrowRight size={20} />
        </button>
      </form>
      {!q.trim() ? (
        <div className="suggest">
          <h3>试试这些关键词</h3>
          <div className="options">
            {["解谜", "博物馆", "包装设计", "校园", "旅游管理", "电商"].map((k) => (
              <button
                className="choice"
                key={k}
                onClick={() => {
                  setQ(k)
                  ref.current?.focus()
                }}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="preview-results">
          <p>
            {results.length ? "找到 " + results.length + " 件作品" : "没有匹配作品，换个词试试"}
            {results.length > 5 && (
              <button type="submit" form="search-all" className="text-link">
                查看全部 {results.length} 件作品
                <ArrowRight size={15} />
              </button>
            )}
          </p>
          {results.slice(0, 5).map(({ work: w, direction: d }) => (
            <Link key={w.id} href={d ? pathHref(d, false) : "/works/" + w.id} onClick={close}>
              <Cover work={w} kind="small" />
              <div>
                <strong>{w.title}</strong>
                <small>
                  {attribution(w)}
                  {d && " · " + d.title}
                </small>
              </div>
              <ArrowUpRight size={18} />
            </Link>
          ))}
        </div>
      )}
    </Dialog>
  )
}

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="毕设指南针首页">
      <svg aria-hidden="true" width="36" height="36" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="19.5" fill="currentColor" />
        <path d="M6.5 33.5 15 15l18.5-8.5L25 25Z" fill="var(--lime)" />
        <path d="m6.5 33.5 9-18.5 9.5 10Z" fill="white" />
        <circle cx="20" cy="20" r="3" fill="currentColor" />
      </svg>
      <span>毕设指南针</span>
    </Link>
  )
}
export function Header() {
  const path = usePathname()
  const params = useSearchParams()
  const { shelf, catalog, assistant } = usePortal()
  const [open, setOpen] = useState<"search" | "menu" | null>(null)
  const id = path.startsWith("/works/") ? path.split("/")[2] : undefined
  const industry = path === "/industries" ? (params.get("industry") ?? "culture") : undefined
  const close = () => setOpen(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (document.querySelector("dialog[open]")) return
        e.preventDefault()
        setOpen("search")
      }
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [])
  useEffect(() => {
    close()
  }, [path])
  const current = path === "/desk" && params.get("tab") === "cs" ? "/desk?tab=cs" : path
  const links = nav.map((n) => (
    <Link
      key={n.href}
      onClick={close}
      aria-current={
        n.href === current || (n.href === "/" && path.startsWith("/works/")) ? "page" : undefined
      }
      onNavigate={n.href === "/desk?tab=cs" ? returnToDirections : undefined}
      href={n.href}
    >
      {n.name}
    </Link>
  ))
  return (
    <>
      <a className="skip" href="#main">
        跳至主要内容
      </a>
      <header className="mast">
        <div className="wrap mast-inner">
          <Brand />
          <nav aria-label="主导航" className="main-nav">
            {links}
          </nav>
          <div className="utilities">
            <button
              className="search-trigger"
              aria-label="搜索作品 ⌘ K"
              aria-keyshortcuts="Meta+k Control+k"
              onClick={() => setOpen("search")}
            >
              <Search size={20} />
              <span>搜索作品</span>
              <kbd>⌘ K</kbd>
            </button>
            <Link
              className="saved-link"
              aria-label={"我的收藏 " + shelf.saved.length + " 件"}
              href="/desk?tab=saved"
            >
              <Bookmark size={20} />
              <span>收藏</span>
              {shelf.saved.length > 0 && <b>{shelf.saved.length}</b>}
            </Link>
            <AskButton
              className="btn ai-btn"
              work={catalog.works.find((w) => w.id === id)}
              industry={
                industry && Object.hasOwn(sectors, industry) ? (industry as Sector) : undefined
              }
            />
            <button
              className="menu-trigger"
              aria-label="打开导航"
              aria-expanded={open === "menu"}
              onClick={() => setOpen("menu")}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      {open === "search" && !assistant && <SearchPanel close={close} />}
      {open === "menu" && (
        <Dialog title="导航" onClose={close}>
          <nav className="side-nav" aria-label="手机导航">
            {links}
          </nav>
        </Dialog>
      )}
    </>
  )
}
export function Footer() {
  return (
    <footer>
      <div className="wrap foot-inner">
        <div>
          <strong>毕设指南针</strong>
          <p>展览封面为 AI 策展配图。原作及作者信息见各作品的公开来源。</p>
        </div>
        <nav aria-label="网站说明">
          <Link href="/guide#evidence">收录标准</Link>
          <Link href="/guide#privacy">隐私与 AI</Link>
          <Link href="/desk">选题工作台</Link>
        </nav>
      </div>
    </footer>
  )
}
