---
version: 1
slug: "web-components-desk-tsx"
primary_target: "web/components/desk.tsx"
related_targets: ["web/components/cs-workspace.tsx","web/components/cs-editor.tsx","web/components/design-assessment.tsx","web/components/implementation.tsx","web/app/computing.css","web/app/assessment.css","web/app/implementation.css"]
---

# 选题工作台的计算机毕设分区

模式为 Operate。沿用技术方案编辑器。学生在机房日光灯下同时打开自己的项目和操作说明，手机上补一次实测结果。用原有白纸底、中文系统字与青柠选中态，便于交替核对。

## Direction contract

**THESIS** 评审之后，学生先核对全部表和全部接口，再按模块交付。验收要能回到一次真实运行，能从失败记录找到改动与下一次复测。

**OWN-WORLD** 沿用左侧章节、右侧编辑区。细线分开共享数据和模块，灰底列出原始条件。用青柠标记当前步骤，文字说明待补、返工与验收状态。

**STORY** 从作品或自拟方案进入。保留原文和评审，按全案核对表、字段、关系及调用约定。将模块排成批次，按任务提交材料。对照预期填写实测，失败后安排返工、复测，勾选材料并核对导出。

**FIRST VIEWPORT** 保留工作台技术方向入口。编辑器里实施指导紧接方案评审，右侧先看本方案的表与模块读写关系和起草操作。起草后以四步导航和当前表的字段清单开场。手机分行，切换步骤让焦点跟随任务标题。

**FORM** seed: none (pinned) “先为整份方案集中设计全部表和接口，再按模块分批开发”。在现有编辑器内从某条失败记录直达返工任务，完成后原路复测。

**FINISH** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
