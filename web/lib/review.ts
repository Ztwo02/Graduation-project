import entries from "../../content/reviews.json"
import type { Direction } from "./model"
import type { Outcome, Trial } from "./notebook"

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

export function compareCheck(d: Direction, focus: 0 | 1, first: Trial, second: Trial) {
  const choice = d.studio?.choices[focus]
  const guide = guideFor(d, focus)
  if (!guide || !choice) return
  // Only the student's own judgement drives the path. Never infer that
  // differently worded notes prove a change or identical notes prove success.
  if (second.outcome === "blocked") return nextCheck(d, focus, "blocked")
  const incomplete = [first, second].find((row) => !row.result.trim() || !row.material.trim())
  if (incomplete) {
    const missing = !incomplete.material.trim() ? "材料或输入" : "实际观察"
    return {
      title: "先补第 " + incomplete.no + " 次的" + missing,
      task:
        "对照「" + (choice.proof ?? choice.title) + "」。没做过就注明缺少什么，预期和观察分开写。",
    }
  }
  if (second.outcome === "unsure" || second.outcome === "different")
    return nextCheck(d, focus, second.outcome)
  if (first.outcome === "different" && second.outcome === "expected") {
    return {
      title: "回头再试第 " + first.no + " 次的反例",
      task:
        "用现在的做法重跑最初出错的那一条，再核对「" +
        guide.keep +
        "」。保留原记录，看改动会不会影响其他情况。",
    }
  }
  if (first.result.replace(/\s+/g, "") === second.result.replace(/\s+/g, ""))
    return {
      title: "两次观察写得一样",
      task: "核对是否真的改变了条件，还是重复使用了旧记录。确认后再试一个边界。" + guide.probe,
    }
  if (!second.expectation.trim())
    return {
      title: "下次先写判断依据",
      task: "先用一句话写下会看到什么、怎样算例外。再试这个变化。" + guide.probe,
    }
  return { title: "下次只改一件事", task: guide.probe }
}
