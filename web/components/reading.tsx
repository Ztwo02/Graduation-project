"use client"
import { useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react"
import { usePortal } from "./portal"
import {
  Gallery,
  Cover,
  External,
  AskButton,
  BookmarkButton,
  CompareButton,
  DeskLink,
  Empty,
} from "./common"
import {
  fields,
  levels,
  period,
  price,
  sourceLabels,
  recordLabels,
  originalLabel,
  resourceLabels,
  sectors,
  mainDirection,
  primary,
  type Industry,
  type Direction,
  type Field,
} from "@/lib/model"

export function DirectionInfo({ direction: d }: { direction: Direction }) {
  const { catalog } = usePortal()
  const links = d.workIds.map((id) => catalog.works.find((w) => w.id === id)!)
  const skills = [...d.skills, ...d.resources.map((r) => resourceLabels[r])]
  return (
    <section className="direction-info" id="direction">
      <div className="reading-grid">
        <div>
          <h2>从这件作品出发</h2>
          <p className="explain">
            以下是独立拟定的选题建议。周期和费用按最小范围估算，需结合学校要求确认。
          </p>
        </div>
        <div>
          <h3>{d.title}</h3>
          <p className="question">{d.question}</p>
          <div className="tokens">
            {[levels[d.level], period(d), price(d), d.teamSize + " 人起"].map((value) => (
              <span key={value}>{value}</span>
            ))}
          </div>
          <dl className="read-list">
            {[
              ["最小范围", d.scope],
              ["技能与资源", skills.join("、")],
              ["交付成果", d.deliverable],
              ["验证方法", d.method + d.measure],
              ["主要风险", d.risk],
              ["备选方案", d.fallback],
              ["第一周", d.firstWeek],
              ["时间充裕时", d.extension],
            ].map(([label, text]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{text}</dd>
              </div>
            ))}
            <div>
              <dt>参考作品</dt>
              <dd className="reference-links">
                {links.map((w) => (
                  <External key={w.id} href={w.url}>
                    {w.title}
                  </External>
                ))}
              </dd>
            </div>
          </dl>
          <div className="actions">
            <CompareButton item={d} />
            <DeskLink item={d} />
          </div>
        </div>
      </div>
    </section>
  )
}

export function WorkDetail({ id }: { id: string }) {
  const { catalog, shelf } = usePortal()
  const work = catalog.works.find((w) => w.id === id)
  if (!work)
    return (
      <Empty title="该作品暂不可查看">
        <Link href="/">返回作品展</Link>
      </Empty>
    )
  const d = mainDirection(catalog, work)
  const related = catalog.works
    .filter((w) => w.id !== id && w.industry === work.industry)
    .slice(0, 4)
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
            AI 策展配图，仅作主题示意。<External href={work.url}>{originalLabel(work)}</External>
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
          <div className="actions">
            <BookmarkButton className="btn secondary" work={work} label />
            <AskButton work={work} text="围绕这件作品选题" className="btn ai-btn" />
          </div>
          {d && (
            <a className="next-section" href="#direction">
              查看衍生选题
              <ArrowRight size={17} />
            </a>
          )}
        </div>
      </section>
      <section className="reading-grid source-info">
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
          {work.source === "author" && (
            <p className="tip">
              毕业设计身份来自项目作者的公开说明，未取得校方认证。{!work.school ? "校名暂缺。" : ""}
            </p>
          )}
          <External href={work.url}>前往{recordLabels[work.record]}</External>
        </div>
      </section>
      {d ? (
        <DirectionInfo direction={d} />
      ) : (
        <div className="note-block">相关方向的引用正在核对，暂不提供对比或推荐。</div>
      )}
      {shelf.compared.length > 0 && (
        <div className="bench-entry">
          <Link href="/desk?tab=compare">
            前往工作台对比 {shelf.compared.length} 个方向
            <ArrowRight size={17} />
          </Link>
        </div>
      )}
      {related.length > 0 && (
        <section className="related">
          <h2>同一行业里的其他做法</h2>
          <Gallery works={related} />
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
            <Link className="study-path" key={field} href={"/works/" + w.id + "#direction"}>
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
