import { z } from "zod"

export const outcomes = {
  expected: "符合预期",
  different: "与预期不同",
  unsure: "还不能判断",
  blocked: "缺材料或许可",
} as const
export const outcomeSchema = z.enum(["expected", "different", "unsure", "blocked"])
export type Outcome = z.infer<typeof outcomeSchema>
