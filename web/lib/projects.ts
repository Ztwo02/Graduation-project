import { z } from "zod"
import { decisionSchema, profileSchema, type Profile, type Decision } from "./planner"
import type { Assistance } from "./services"
import type { Direction } from "./model"

export const entryNames = {
  material: "用了什么材料或输入",
  result: "实际看到了什么",
  next: "准备怎么改",
} as const
const note = z.string().max(180)
export const entrySchema = z.strictObject({ material: note, result: note, next: note })
export type RecordLine = z.infer<typeof entrySchema>
export const projectSchema = z.strictObject({
  key: z.string().uuid(),
  direction: z.string().regex(/^[a-z0-9-]{2,60}$/),
  conditions: profileSchema.shape.conditions.omit({ interest: true }),
  skills: profileSchema.shape.skills,
  decision: decisionSchema,
  aided: z.union([
    z.literal(false),
    z.literal("千问"),
    z.literal("OpenAI"),
    z.literal("千问和 OpenAI"),
  ]),
  progress: z.array(z.int().min(1).max(104)).max(104),
  record: entrySchema,
  // The title and action identify what the student agreed to practise.
  // A reissued direction cannot silently reassign an existing notebook.
  choice: z.string().max(16),
  action: z.string().max(72),
})
export type Project = z.infer<typeof projectSchema>
export function newProject(
  d: Direction,
  p: Profile,
  decision: Decision,
  aid: Assistance = false,
): Project {
  const choice = d.studio?.choices[decision.focus]
  if (!choice) throw Error("没有可供练习的方向。")
  const { interest: _interest, ...conditions } = p.conditions
  return projectSchema.parse({
    key: crypto.randomUUID(),
    direction: d.id,
    conditions,
    skills: p.skills,
    decision,
    aided: aid === true ? "千问" : aid,
    progress: [],
    record: { material: "", result: "", next: "" },
    choice: choice.title,
    action: choice.action,
  })
}
export function asProfile(project: Project): Profile {
  return { conditions: project.conditions, skills: project.skills, pin: project.direction }
}
export function unchanged(project: Project, d: Direction) {
  const option = d.studio?.choices[project.decision.focus]
  return (
    d.id === project.direction &&
    option?.title === project.choice &&
    option.action === project.action
  )
}
