"use client"
import { defineCatalog, type Spec } from "@json-render/core"
import { defineRegistry, JSONUIProvider, Renderer } from "@json-render/react"
import { schema } from "@json-render/react/schema"
import { counselSchema, type Counsel } from "@/lib/mentoring"

// Keep source links, choices, persistence and navigation out of model output.
const catalog = defineCatalog(schema, {
  components: {
    FollowUp: {
      props: counselSchema,
      description: "已通过候选和资源检查的一次建议、一个追问和一项操作。不能附带链接或操作。",
    },
  },
  actions: {},
})
const { registry } = defineRegistry(catalog, {
  components: {
    FollowUp: ({ props }) => (
      <div className="mentor-copy">
        <p>{props.reason}</p>
        <p>{props.action}</p>
        <strong>{props.question}</strong>
      </div>
    ),
  },
})
export default function MentorNote({ value }: { value: Counsel }) {
  const spec: Spec = {
    root: "question",
    elements: { question: { type: "FollowUp", props: counselSchema.parse(value), children: [] } },
  }
  return (
    <JSONUIProvider registry={registry}>
      <Renderer registry={registry} spec={spec} />
    </JSONUIProvider>
  )
}
