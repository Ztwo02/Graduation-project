import type { Direction } from "./model"
import { guideFor } from "./review"

export const labs = [
  {
    id: "study-room-01",
    choice: "座位预约的时段边界测试",
    label: "自习室预约",
    field: "计算机",
    title: "早到一分钟，还能约到座位吗？",
    intro: "A 座已约 09:00 至 10:00，B 座空闲。结束时刻可以交接。每次试订都从同一张预约表开始。",
  },
  {
    id: "xiangbo-02",
    choice: "折页观察的图文对位",
    label: "文物折页",
    field: "设计",
    title: "翻到问题时，局部图还在眼前吗？",
    intro: "把一张折页简化成六个面。每次只能看到相邻两面。观察问题固定在第 3 面，试着移动配图。",
  },
  {
    id: "returns-01",
    choice: "退货运费的承担条件",
    label: "退货条款",
    field: "经管",
    title: "谁先付运费，谁最终承担？",
    intro: "假设是非质量原因退货。只按眼前这段虚构说明判断，找不到支持的字句就选「未说明」。",
  },
] as const
export type Lab = (typeof labs)[number]

export function labFor(direction: Direction, focus: 0 | 1): Lab | undefined {
  if (focus !== 0 || !guideFor(direction, focus)) return
  return labs.find((l) => l.id === direction.id && l.choice === direction.studio?.choices[0].title)
}
export const labHref = (id: Lab["id"]) => "/desk?tab=plan&lab=" + id

export type Seat = "A" | "B"
export function clockTime(offset: number) {
  const hours = 9 + Math.floor(offset / 60)
  return String(hours).padStart(2, "0") + ":" + String(offset % 60).padStart(2, "0")
}
export function booking(seat: Seat, start: number) {
  if (!Number.isInteger(start) || start < 0 || start >= 120)
    throw RangeError("申请时间不在演示范围内")
  const minutes = seat === "A" ? Math.max(0, 60 - start) : 0
  const reason =
    seat === "B"
      ? "B 座空闲。另一座位同一时段的预约不影响它。"
      : minutes > 0
        ? "同一座位重叠 " + minutes + " 分钟。只要共同占用了一分钟，也要拒绝。"
        : start === 60
          ? "两段在 10:00 正好相接。前一场结束就可以交接，没有重叠。"
          : "上一场已经结束。两次预约之间有 " + (start - 60) + " 分钟空档。"
  return { minutes, reason, pass: minutes === 0 }
}

export const panels = ["全貌", "口沿", "问题", "留白", "留白", "出处"]
export const slots = [2, 4, 5] as const
export type Slot = (typeof slots)[number]
export function fold(left: number, detail: Slot) {
  if (!Number.isInteger(left) || left < 1 || left > 5) throw RangeError("折页超出范围")
  const visible = [left, left + 1]
  const showsBoth = visible.includes(3) && visible.includes(detail)
  const reason = showsBoth
    ? "问题和局部图都在眼前。把纸折起来，再检查图案有没有被折缝挡住。"
    : Math.abs(detail - 3) > 1
      ? "第 " + detail + " 面和第 3 面不相邻。无论怎样翻动，这一版都无法同时看到两者。"
      : "本次只露出第 " +
        left +
        "、" +
        (left + 1) +
        " 面。试着翻到第 " +
        Math.min(detail, 3) +
        "、" +
        Math.max(detail, 3) +
        " 面。"
  return { visible, showsBoth, reason }
}

export const payers = ["买家", "店铺", "未说明"] as const
export type Payer = (typeof payers)[number]
export const terms = [
  {
    name: "甲店",
    text: "购买本商品享包邮服务，签收后七天内可以无理由退货。",
    initial: "未说明",
    final: "未说明",
    reason: "包邮讲的是发出时的费用。可以退货也没有说明寄回运费由谁出。",
  },
  {
    name: "乙店",
    text: "非质量问题寄回时，买家先行垫付。审核通过后，店铺全额补回寄件费。",
    initial: "买家",
    final: "店铺",
    reason: "「先行垫付」回答谁先付。「店铺全额补回」说明通过审核后由店铺最终负担。",
  },
  {
    name: "丙店",
    text: "质量问题寄回，运费由本店承担。其他原因退回，请买家先行垫付寄回运费。",
    initial: "买家",
    final: "未说明",
    reason: "店铺承担只适用于质量问题。其他情形只交代垫付人，未交代最终承担方。",
  },
] as const
export function classify(term: (typeof terms)[number], initial: Payer, final: Payer) {
  const missing = []
  if (initial !== term.initial) missing.push("谁先付")
  if (final !== term.final) missing.push("谁最终承担")
  return {
    correct: !missing.length,
    reason: (missing.length ? "再查「" + missing.join("」和「") + "」。" : "") + term.reason,
  }
}
