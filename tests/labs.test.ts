import test from "node:test"
import assert from "node:assert/strict"
import {
  labFor,
  labs,
  booking,
  clockTime,
  fold,
  slots,
  payers,
  terms,
  classify,
} from "../web/lib/labs"
import { localCatalog } from "../web/lib/catalog"
test("三个演练只挂到对应题目，不覆盖同方向的第二个问题", () => {
  const active = localCatalog.directions
    .flatMap((d) => [labFor(d, 0), labFor(d, 1)])
    .filter(Boolean)
  assert.deepEqual(new Set(active), new Set(labs))
  for (const lab of labs) {
    const d = structuredClone(localCatalog.directions.find((d) => d.id === lab.id)!)
    assert.equal(labFor(d, 1), undefined)
    d.studio!.choices[0].title = "替换主题"
    assert.equal(labFor(d, 0), undefined)
  }
})

test("自习区按分钟模拟，不把相接判为冲突，也不影响邻座", () => {
  assert.equal(clockTime(59), "09:59")
  assert.equal(clockTime(60), "10:00")
  for (let i = 0; i < 120; i++) {
    assert.equal(booking("A", i).pass, i >= 60)
    assert.equal(booking("B", i).pass, true)
  }
  assert.equal(booking("A", 59).minutes, 1)
  for (const n of [-1, 120, 1.2, NaN]) assert.throws(() => booking("A", n))
})
test("六面折页的左右窗口只展出相邻两面，局部图移动后重新判断", () => {
  for (const slot of slots) {
    const indexes = [1, 2, 3, 4, 5].filter((i) => fold(i, slot).showsBoth)
    assert.deepEqual(indexes, slot === 2 ? [2] : slot === 4 ? [3] : [])
  }
  assert.deepEqual(fold(5, 4).visible, [5, 6])
  assert.throws(() => fold(6, 4))
})
test("退货示例分开核对垫付人和最终承担方，只接受原句支持的组合", () => {
  for (const term of terms) {
    const right = payers
      .flatMap((i) => payers.map((f) => classify(term, i, f)))
      .filter((r) => r.correct)
    assert.equal(right.length, 1)
  }
  assert.equal(classify(terms[2], "买家", "未说明").correct, true)
  assert.equal(classify(terms[0], "店铺", "店铺").correct, false)
})
