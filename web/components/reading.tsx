"use client"
import { useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowDown, ArrowLeft, ArrowRight, ChevronRight } from "lucide-react"
import { StudyPaths } from "./study-paths"
import { usePortal } from "./portal"
import { Gallery, Cover, External, AskButton, BookmarkButton, Empty } from "./common"
import {
  fields,
  sourceLabels,
  sourceEntry,
  recordLabels,
  originalLabel,
  sectors,
  directionsFor,
  mainDirection,
  pathHref,
  primary,
  type Industry,
  type Field,
} from "@/lib/model"

export function WorkDetail({ id }: { id: string }) {
  const { catalog } = usePortal()
  const work = catalog.works.find((w) => w.id === id)
  if (!work)
    return (
      <Empty title="该作品暂不可查看">
        <Link href="/">返回作品展</Link>
      </Empty>
    )
  const entry = sourceEntry(work)
  const choices = directionsFor(catalog, work)
  const related = catalog.works
    .filter((w) => w.id !== id && w.industry === work.industry && w.field === work.field)
    .slice(0, 3)
  return (
    <article className="wrap reading">
      <div className="crumbs">
        <Link href="/#exhibits">
          <ArrowLeft size={18} />
          作品展
        </Link>
        <ChevronRight />
        <Link href={"/industries?industry=" + work.industry}>{sectors[work.industry]}</Link>
        <ChevronRight />
        <Link href={"/?field=" + work.field + "#exhibits"}>{fields[work.field]}</Link>
      </div>
      <section className="work-intro">
        <figure>
          <div className={"work-image" + (work.feature ? " panorama" : "")}>
            <Cover work={work} kind="full" eager />
          </div>
          <figcaption>
            <span>AI 策展配图，仅作主题示意。</span>
            <External href={work.url}>{originalLabel(work)}</External>
            {entry && <External href={entry.href}>{entry.label}</External>}
          </figcaption>
        </figure>
        <div className="work-meta">
          <h1>{work.title}</h1>
          <p className="author">
            {[work.school, work.author, work.year].filter(Boolean).join("  ·  ")}
          </p>
          <div className="tokens">
            {work.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <p>{work.description}</p>
          {work.guide && (
            <div className="work-insight">
              <h2>这件作品值得学什么</h2>
              <p>{work.guide.insight}</p>
            </div>
          )}
          <div className="actions">
            {choices.length > 0 && (
              <a className="btn lime" href="#direction">
                看 {choices.length} 个选题方向 <ArrowDown size={17} />
              </a>
            )}
            <BookmarkButton className="btn secondary" work={work} label />
            <AskButton work={work} text="围绕这件作品选题" className="text-link work-coach" />
          </div>
        </div>
      </section>
      {choices.length ? (
        <StudyPaths choices={choices} />
      ) : (
        <div className="note-block">相关方向的引用正在核对，暂不提供对比或推荐。</div>
      )}
      <section className="reading-grid source-info" id="source">
        <div>
          <h2>原作档案</h2>
          <p className="explain">
            {sourceLabels[work.source]} · {recordLabels[work.record]}
            <br />
            资料核对日期 {work.checkedAt}
          </p>
        </div>
        <div>
          <h3>{work.original}</h3>
          <p>{work.evidence}</p>
          {work.guide && (
            <dl className="read-list">
              <div>
                <dt>先看哪里</dt>
                <dd>{work.guide.look}</dd>
              </div>
              <div>
                <dt>资料边界</dt>
                <dd>{work.guide.boundary}</dd>
              </div>
            </dl>
          )}
          {work.source === "author" && (
            <p className="tip">
              毕业设计身份来自项目作者的公开说明，未取得校方认证。{!work.school ? "校名暂缺。" : ""}
            </p>
          )}
          <div className="reference-links">
            <External href={work.url}>前往{recordLabels[work.record]}</External>
            {entry && <External href={entry.href}>{entry.label}</External>}
          </div>
        </div>
      </section>
      {related.length > 0 && (
        <section className="related related-paths">
          <h2>{sectors[work.industry]}还有哪些做法</h2>
          <Gallery
            works={related.map((work) => ({ work, direction: mainDirection(catalog, work) }))}
          />
        </section>
      )}
    </article>
  )
}

const perspectives = { question: "研究问题", firstWeek: "第一周", measure: "怎么验证" } as const

function IndustryStudy({ study }: { study: NonNullable<Industry["spotlight"]> }) {
  const { catalog } = usePortal()
  const [perspective, setPerspective] = useState<keyof typeof perspectives>("question")
  return (
    <section className="industry-study" aria-label="跨专业选题对照">
      <h2>{study.question}</h2>
      <div className="options" role="group" aria-label="对照内容">
        {(Object.keys(perspectives) as (keyof typeof perspectives)[]).map((key) => (
          <button
            type="button"
            className="choice"
            aria-pressed={perspective === key}
            key={key}
            onClick={() => setPerspective(key)}
          >
            {perspectives[key]}
          </button>
        ))}
      </div>
      <div className="study-rows" aria-live="polite" aria-atomic="true">
        {(Object.keys(fields) as Field[]).map((field) => {
          const d = catalog.directions.find((item) => item.id === study.directions[field])
          if (!d) return null
          const w = primary(catalog, d)
          return (
            <Link className="study-path" key={field} href={pathHref(d)}>
              <Cover work={w} kind="small" />
              <div>
                <span>{fields[field]}</span>
                <h3>{d.title}</h3>
                <p>{d[perspective]}</p>
              </div>
              <ArrowRight size={19} aria-hidden="true" />
            </Link>
          )
        })}
      </div>
    </section>
  )
}
export function Industries() {
  const { catalog } = usePortal()
  const params = useSearchParams()
  const industry =
    catalog.industries.find((i) => i.id === params.get("industry")) ?? catalog.industries[0]
  if (!industry)
    return (
      <Empty title="行业资料正在整理">
        <Link href="/">返回作品展</Link>
      </Empty>
    )
  const works = catalog.works.filter((w) => w.industry === industry.id)
  const cover = works.find((w) => w.id === industry.cover) ?? works[0]
  return (
    <div className="wrap industries subpage">
      <div className="section-head">
        <h1>行业探索</h1>
        <div className="options">
          {catalog.industries.map((i) => (
            <button
              key={i.id}
              className="choice"
              aria-pressed={industry.id === i.id}
              onClick={() => window.history.pushState(null, "", "/industries?industry=" + i.id)}
            >
              {i.title}
            </button>
          ))}
        </div>
      </div>
      <section className="industry-hero" aria-live="polite">
        {cover && <Cover work={cover} eager kind="full" />}
        <div>
          <h2>{industry.title}</h2>
          <p>{industry.description}</p>
          <ol>
            {industry.stages.map((s, i) => (
              <li key={s}>
                {!!i && <ChevronRight size={15} />}
                {s}
              </li>
            ))}
          </ol>
        </div>
        <small>AI 策展配图</small>
      </section>
      <div className="industry-grid">
        <section key={industry.id}>
          {industry.spotlight && <IndustryStudy study={industry.spotlight} />}
          <details className="field-questions" open={!industry.spotlight}>
            <summary>{industry.spotlight ? "更多专业切入点" : "三个专业，怎么切入？"}</summary>
            <ul>
              {(Object.keys(fields) as Field[]).map((key) => (
                <li key={key}>
                  <Link href={"/?field=" + key + "&industry=" + industry.id + "#exhibits"}>
                    <strong>{fields[key]}</strong>
                    <span>{industry.questions[key]}</span>
                    <ArrowRight size={19} />
                  </Link>
                </li>
              ))}
            </ul>
          </details>
          <AskButton
            text={"从" + industry.title + "开始选题"}
            industry={industry.id}
            className="btn ai-btn"
          />
        </section>
        <aside>
          <h2>行业观察</h2>
          <External href={industry.url}>{industry.name}</External>
          <p>{industry.sourceNote}</p>
          <small>行业参考，独立于毕业作品库。</small>
        </aside>
      </div>
      <section className="related">
        <h2>{industry.title}的毕业作品</h2>
        {works.length ? (
          <Gallery works={works} source />
        ) : (
          <p className="tip">此行业的作品目前正在核对。</p>
        )}
      </section>
    </div>
  )
}
