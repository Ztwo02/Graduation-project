---
version: 1
slug: "web-components-desk-tsx"
primary_target: "web/components/desk.tsx"
related_targets: ["web/components/cs-workspace.tsx","web/components/cs-editor.tsx","web/app/computing.css"]
---

# 选题工作台的计算机毕设分区

模式为 Operate。延续工作台分区、比较与本机编辑。学生在机房日光灯下点开一个题目，或在手机上带着自己的想法进来。白底、清晰的标题和紧邻实例的操作让两种入口都容易找。

## Direction contract

**THESIS** 学生能亲手决定先做哪条功能、用什么数据检验。每个技术方向都给出一组能手算的输入与预期。

**OWN-WORLD** 沿用工作台纸白底、墨黑标题、灰底纸页和青柠选中提示。保留藏品图的小幅裁切和来源署名。数据流与测试共用同一组学生填写的字段。

**STORY** 按想练的技术查看实例，再把两到三条路线并排对照。也能直接自拟题目。选定首版与暂缓功能后核对模块、数据约束、测试和第一周交付物。分享由学生自己决定。

**FIRST VIEWPORT** 工作台标题和页签之下，自拟题目的按钮与计算机方向标题齐平。技术筛选下方左侧为可选的题目和所需时间，右侧首个实例露出输入、处理、预期及开始按钮。手机收成单列，选中的实例靠近题目。

**FORM** seed: none (pinned) “既能按技术方向逛和比较，也能带着自己的题目开始设计”。扩展既有工作台列表与编辑分栏，继承操作区与移动端的顺序。

**FINISH** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
