import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PDFDocument, PDFName } from "pdf-lib"
import { localCatalog } from "../web/lib/catalog"
import { toProfile, planLesson } from "../web/lib/planner"
import { newProject } from "../web/lib/projects"
import { projectPdf, briefPdf } from "../web/lib/pdf"

const font = readFile("web/public/fonts/discussion.ttf")
test("所有分周行动方案和导师讨论单可导出，带出处与实际服务名，不带个人试做记录", async () => {
  const bytes = await font
  const problems: string[] = []
  for (const d of localCatalog.directions) {
    const p = toProfile(
      { weeks: d.weeks[1], budget: d.cost, teamSize: d.teamSize, excluded: [] },
      d.id,
    )
    for (const focus of [0, 1] as const) {
      const choice = {
        focus,
        subject: d.studio!.examples[focus],
        aim: "想知道手边的材料够不够比较",
        criterion: "同一份材料改变一个条件，换顺序再做一次，核对判断是否仍然一致",
      }
      const item = newProject(d, p, choice, "OpenAI")
      item.record.material = "不应出现在纸张上的内容🌿"
      try {
        const plan = await PDFDocument.load(await projectPdf(bytes, localCatalog, item, true))
        assert.ok(plan.getPageCount() >= 2 && plan.getPageCount() <= 3)
        assert.ok(plan.getPage(0).node.has(PDFName.of("Annots")))
        assert.match(plan.getSubject()!, /OpenAI/)
        const lesson = planLesson(localCatalog, d.id, p, choice, item.aided)
        const discussion = await PDFDocument.load(
          await briefPdf(bytes, localCatalog, d, lesson.draft, item.aided, true),
        )
        assert.equal(discussion.getPageCount(), 1)
        assert.match(discussion.getSubject()!, /OpenAI/)
      } catch (e) {
        problems.push(d.id + " " + focus + " " + String(e))
      }
    }
  }
  assert.deepEqual(problems, [])
})
test("撤回引用或方向改版后阻止导出旧行动方案", async () => {
  const data = structuredClone(localCatalog)
  const d = data.directions[0]
  const project = newProject(d, toProfile({ budget: 100 }), { subject: "苹果", aim: "", focus: 0 })
  const bytes = await font
  d.studio!.choices[0].title = "已改变"
  await assert.rejects(projectPdf(bytes, data, project), /变更/)
  data.works.find((w) => w.id === d.workIds[0])!.status = "paused"
  await assert.rejects(projectPdf(bytes, data, project), /变更/)
})
