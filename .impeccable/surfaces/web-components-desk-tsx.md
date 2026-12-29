---
version: 1
slug: "web-components-desk-tsx"
primary_target: "web/components/desk.tsx"
related_targets: ["web/components/cs-workspace.tsx","web/components/cs-editor.tsx","web/components/design-assessment.tsx","web/app/computing.css","web/app/assessment.css"]
---

# 选题工作台的计算机毕设分区

模式为 Operate。扩展原有工作台。学生在机房日光灯下核对一组输入和预期，也会在手机上改一条规则。白底、清晰标题和原文旁的操作沿用既有编辑器。

## Direction contract

**THESIS** 学生能说出最该先改哪一处、原因和验证办法。修改指向一个字段或用例，保留本人决定权。

**OWN-WORLD** 保留作品浏览、比较和编辑分栏。灰底纸页展示原文，青柠标出选中项。用文字区分本机提示、模型建议与修改记录。

**STORY** 从真实作品或自拟题目开始。写好首版功能、数据、测试、首周任务，先查一处矛盾。自选要交给模型的字段，核对后单次发送。对照原文修改，能撤回并复查。

**FIRST VIEWPORT** 沿用章节导航，评审入口紧邻覆盖数。右侧先显示检查范围、可选的 AI 操作和首条具体问题。手机导航排在内容前，原文与修改稿纵排。

**FORM** seed: none (pinned) “先看问题和原因，再逐条预览改法、编辑采纳、撤回并复查”。在已有编辑器内逐条对照，与原稿共用数据。

**FINISH** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
