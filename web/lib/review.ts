import entries from "../../content/reviews.json"
import type { Direction } from "./model"
import type { Outcome } from "./notebook"

type Guide = {
  id: string
  focus: number
  question: string
  keep: string
  probe: string
  limit: string
  ask: string
}
const guides = new Map<string, Guide>(Object.entries(entries))

// Editorial advice is separate from the original work and the student's data.
// A reissued question never inherits an old intervention by position alone.
export function guideFor(direction: Direction, focus: 0 | 1) {
  const choice = direction.studio?.choices[focus]
  if (!choice) return
  const guide = guides.get(choice.title)
  if (guide?.id !== direction.id || guide.focus !== focus || guide.question !== choice.question)
    return
  return guide
}

export function nextCheck(d: Direction, focus: 0 | 1, status: Outcome) {
  const guide = guideFor(d, focus)
  const choice = d.studio?.choices[focus]
  if (!guide || !choice) return
  const proof = choice.proof ?? choice.title
  const common = { guide, ask: guide.ask }
  switch (status) {
    case "expected":
      return {
        ...common,
        title: "换一个容易出错的条件",
        task: guide.probe,
        proof: choice.followUp?.proof ?? proof,
      }
    case "different":
      return {
        ...common,
        title: "先定位第一处差异",
        task:
          "先保持「" +
          guide.keep +
          "」不变，重复原来的操作。并排写下预期与实际，圈出第一次对不上的位置。",
        proof: "原始材料、首次差异和按原条件复查的结果",
      }
    case "unsure":
      return {
        ...common,
        title: "把看见的和推测的分开",
        task: "对照「" + proof + "」，给每条判断标出原文、图面或输入位置。找不到依据的先写待核对。",
        proof: "一条能定位的观察和一处还缺的依据",
      }
    case "blocked":
      return {
        ...common,
        title: "先缩小到有把握的部分",
        task:
          "先停下缺少许可或材料的步骤。用空表或自拟情境演练怎样记录「" +
          proof +
          "」，标明模拟，不能当实测。",
        proof: "缺少的条件、可替代的材料和需要导师确认的范围",
        ask: "在材料或许可落实前，可以先用模拟材料演示「" + choice.title + "」的哪一步？",
      }
  }
}
