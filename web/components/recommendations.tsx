"use client"
import { createContext, useContext } from "react"
import { z } from "zod"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { defineCatalog, type Spec } from "@json-render/core"
import { JSONUIProvider, Renderer, defineRegistry } from "@json-render/react"
import { schema } from "@json-render/react/schema"
import { selectedSchema, angles, type Choice } from "@/lib/selection"
import {
  primary,
  pathHref,
  period,
  price,
  resourceLabels,
  sourceLabels,
  originalLabel,
  type Constraints,
} from "@/lib/model"
import { toProfile } from "@/lib/planner"
import { draftWithPlan, planFor } from "@/lib/brief-plan"
import { conflicts, matchExplanation } from "@/lib/match"
import { serviceNames, combined } from "@/lib/services"
import { assistance } from "@/lib/shelf"
import { usePortal } from "./portal"
import { External, CompareButton, DeskLink, Cover, BookmarkButton } from "./common"

export const recommendationCatalog = defineCatalog(schema, {
  components: {
    Results: {
      props: z.strictObject({}),
      slots: ["default"],
      description: "已确认条件下的结果，最多三个。",
    },
    Direction: {
      props: selectedSchema,
      description: "展示已发布方向的原作、范围、验证依据和风险。只能传入已核验编号和一个依据键。",
    },
  },
  actions: {},
})
const Request = createContext<{ conditions: Constraints; assisted: boolean }>({
  conditions: {},
  assisted: false,
})
function Item({ choice }: { choice: Choice }) {
  const { catalog, ask, change, shelf, setPlan, setStarter, storage, onlineModel } = usePortal()
  const { conditions: constraints, assisted } = useContext(Request)
  const d = catalog.directions.find((item) => item.id === choice.id)
  if (!d || conflicts(catalog, d, constraints).length) return null
  const w = primary(catalog, d)
  const record = () => {
    if (assisted && onlineModel) change({ type: "assisted", id: d.id, service: onlineModel })
  }
  const close = () => {
    record()
    ask(null)
  }
  const prepare = () => {
    const plan = planFor(catalog, d, constraints)
    setPlan(plan)
    const value = draftWithPlan(
      d,
      plan,
      combined(
        assistance(shelf, plan.id),
        assisted && onlineModel ? serviceNames[onlineModel] : false,
      ),
    )
    if (!shelf.drafts[plan.id]) change({ type: "start", id: plan.id, value })
    close()
  }
  return (
    <article className="suggestion" data-choice={d.id}>
      <div className="suggestion-head">
        <Link href={pathHref(d)} onClick={close}>
          <Cover work={w} kind="small" />
          <span>
            {w.title}
            <small>{sourceLabels[w.source]}</small>
          </span>
        </Link>
        <BookmarkButton work={w} className="circle" onAdd={record} />
      </div>
      <h4>{d.title}</h4>
      <p className="suggestion-facts">
        {period(d)} · {price(d)} · {d.skills.slice(0, 2).join(" / ")}
      </p>
      <p>{d.question}</p>
      <p className="advice">
        <strong>匹配理由</strong>
        {matchExplanation(d, constraints)}
      </p>
      <p className="advice">
        <strong>{angles[choice.angle]}</strong>
        {d[choice.angle]}
      </p>
      {choice.angle !== "scope" && (
        <p className="advice">
          <strong>最小范围</strong>
          {d.scope}
        </p>
      )}
      <p className="advice">
        <strong>注意</strong>
        {d.resources.length
          ? "需要" + d.resources.map((r) => resourceLabels[r]).join("和") + "。"
          : ""}
        {d.risk}
      </p>
      <details>
        <summary>
          如何验证
          <ChevronDown size={15} />
        </summary>
        <p>{d.measure}</p>
      </details>
      <div className="suggestion-sources">
        {d.workIds.map((id) => {
          const ref = catalog.works.find((item) => item.id === id)!
          return (
            <External key={id} href={ref.url}>
              {originalLabel(ref)}《{ref.original}》
            </External>
          )
        })}
      </div>
      {d.studio && (
        <Link
          href={"/desk?tab=plan&direction=" + d.id}
          className="text-link plan-shortcut"
          onNavigate={() => {
            const seed = toProfile(constraints, d.id)
            // Only transfer confirmed filters and skill tags, no chat text or consent.
            delete seed.conditions.interest
            setStarter({
              profile: seed,
              service: assisted && onlineModel ? onlineModel : undefined,
            })
            close()
          }}
        >
          按我的条件定制方案
        </Link>
      )}
      <p className="plan-hint">
        {shelf.drafts[d.id]
          ? "已有草稿会保留，可在讨论单里对照本次计划。"
          : "写讨论单会在本机保存条件、首周任务和导师问题，不含对话原文。"}
      </p>
      <div className="actions">
        <CompareButton item={d} onAdd={record} />
        {storage === "reading" ? (
          <span className="tip">正在读取本机草稿…</span>
        ) : (
          <DeskLink item={d} onNavigate={prepare} />
        )}
      </div>
    </article>
  )
}
const { registry } = defineRegistry(recommendationCatalog, {
  components: {
    Results: ({ children }) => <div className="suggestions">{children}</div>,
    Direction: ({ props }) => <Item choice={props} />,
  },
})
// No external object is interpreted as a Spec. Keys, hierarchy, props and all
// click handlers belong to this code. No streamed URLs, actions or expressions.
function toSpec(items: Choice[]): Spec {
  const elements: Spec["elements"] = {
    results: { type: "Results", props: {}, children: items.map((i) => i.id) },
  }
  for (const item of items)
    elements[item.id] = { type: "Direction", props: selectedSchema.parse(item), children: [] }
  return { root: "results", elements }
}
export function Recommendations({
  items,
  conditions,
  assisted,
}: {
  items: Choice[]
  conditions: Constraints
  assisted: boolean
}) {
  return (
    <Request.Provider value={{ conditions, assisted }}>
      <JSONUIProvider registry={registry}>
        <Renderer registry={registry} spec={toSpec(items)} />
      </JSONUIProvider>
    </Request.Provider>
  )
}
