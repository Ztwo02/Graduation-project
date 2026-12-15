import { type ReviewTurn } from "../web/lib/mentoring"
import { type Outcome } from "../web/lib/notebook"

// Synthetic questions for manual review. No notebook fields and no student text.
const questions = {
  "study-room-01": {
    expected: "相接时能约，下一步怎样只改一个时间条件？",
    different: "如果手算和程序不同，该从哪个时间点查起？",
    unsure: "要保留哪些时间才能说明两段有没有重叠？",
    blocked: "没有真实预约表，可以先拿什么演练？",
  },
  "xiangbo-02": {
    expected: "局部图在问题旁边，还要怎样检查折缝？",
    different: "纸样展开时没问题，折起来看不到图，该先看什么？",
    unsure: "能看到配图和看得懂图案该怎样分开记录？",
    blocked: "没有展馆的图像授权，怎样先试折法？",
  },
  "returns-01": {
    expected: "如果退货说明只提到了垫付，应该保留哪一栏空白？",
    different: "两次对同一句运费说明的判断不同，如何复核？",
    unsure: "",
    blocked: "没有商家订单，怎样练习区分先付和最终承担？",
  },
} satisfies Record<string, Record<Outcome, string>>
export const reviewCases = Object.entries(questions).flatMap(([id, items]) =>
  Object.entries(items).map(([value, question]): ReviewTurn => ({
    id,
    focus: 0,
    outcome: value as Outcome,
    question,
  })),
)

export function reviewCase(args: string[]) {
  const live = args[0] === "--live"
  const keys = args.slice(live ? 1 : 0)
  if (!live && !keys.length) keys.push("study-room-01", "different")
  if (keys.length !== 2) return
  const turn = reviewCases.find((t) => t.id === keys[0] && t.outcome === keys[1])
  if (turn) return { live, turn }
}
