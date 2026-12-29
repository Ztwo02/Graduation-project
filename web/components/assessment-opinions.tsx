"use client"
import { createContext, useContext } from "react"
import { z } from "zod"
import { defineCatalog, type Spec } from "@json-render/core"
import { defineRegistry, JSONUIProvider, Renderer } from "@json-render/react"
import { schema } from "@json-render/react/schema"
import { maxOpinions } from "@/lib/design-contract"
import type { ModelFinding } from "@/lib/design-feedback"
import { FindingItem, type ReviewControls } from "./assessment-edit"

// No model object, expression, HTML or action is interpreted as an element.
// Only the ordinal of an opinion validated at both boundaries reaches a spec.
const index = z.strictObject({
  index: z
    .int()
    .min(0)
    .max(maxOpinions - 1),
})
export const assessmentCatalog = defineCatalog(schema, {
  components: {
    Review: {
      props: z.strictObject({}),
      slots: ["default"],
      description: "本人本次核对的技术方案评审意见。",
    },
    Opinion: {
      props: index,
      description: "仅通过索引展示已经核验的意见。修改和撤回必须由学生本人操作。",
    },
  },
  actions: {},
})
type Group = { items: ModelFinding[]; controls: ReviewControls }
const Active = createContext<Group | null>(null)
function Opinion({ position }: { position: number }) {
  const group = useContext(Active)
  const item = group?.items[position]
  return group && item ? <FindingItem key={item.id} item={item} controls={group.controls} /> : null
}
const { registry } = defineRegistry(assessmentCatalog, {
  components: {
    Review: ({ children }) => <div className="assessment-items">{children}</div>,
    Opinion: ({ props }) => <Opinion position={props.index} />,
  },
})
export function assessmentSpec(count: number): Spec {
  const elements: Spec["elements"] = { root: { type: "Review", props: {}, children: [] } }
  for (let i = 0; i < count; i++) {
    const key = "item" + i
    elements.root.children!.push(key)
    elements[key] = { type: "Opinion", props: index.parse({ index: i }), children: [] }
  }
  return { root: "root", elements }
}
export default function Opinions(group: Group) {
  return (
    <Active.Provider value={group}>
      <JSONUIProvider registry={registry}>
        <Renderer registry={registry} spec={assessmentSpec(group.items.length)} />
      </JSONUIProvider>
    </Active.Provider>
  )
}
