# GradCompass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** 实现可以在本地使用、从作品发现到导师讨论的完整选题流程。

**Architecture** Next.js 单应用，作品和建议单独存储，PostgreSQL 和本地内容提供同一种只读契约。AI 层仅向白名单组件传递校验后的数据。

**Tech Stack** Next.js / React / TypeScript / Tailwind CSS / JSON Render / IndexedDB / PostgreSQL / pdf-lib。

**Spec** [PRODUCT.md](../../../PRODUCT.md) 与 [.impeccable/surfaces/home.md](../../../.impeccable/surfaces/home.md)。

## Global Constraints

18 件作品覆盖九组交叉条件。不得虚构原作事实，行业参考不混入作品。助手须允许非 AI 使用。遵守 AGENTS.md。手机与桌面都需完成两类导出。

## Review Focus

- 给定过短周期也不放宽限制。
- 来源暂停的作品退出推荐，历史收藏可清理。
- 终端刷新、隐私模式、切换题目不应丢失已有文字。
- 模型失败与伪造引用不能污染原作字段。
- 中文长内容可读，讨论单导出只有一页。

---

### Task 1 · 内容和筛选

- [ ] 在 tests 与 evals 编写九组分布、引用完整性、超短工期、缺失资源和下架场景，先验证缺少模块时失败。
- [ ] 在 content 内实现作品、行业和方向数据，在 web/lib 实现 getCatalog() 与 matchDirections(catalog, constraints)。验证返回最多三条，且只含关联到已发布作品的可行方向。
- [ ] 运行 npm test，通过后保存首个可用数据版本。

### Task 2 · 作品展与工作台

- [ ] 编写首页浏览、收藏刷新、无结果恢复、对比、替换题目后返回的浏览器用例。
- [ ] 实现 web/app 页面与 web/components 导航、画廊、详情、行业页、指南、工作台。浏览器只持久化收藏、按作品记录的笔记、按方向记录的讨论单及对比 ID。
- [ ] 断言具名链接可操作、分享地址能恢复筛选，手机宽度下无横向溢出。

### Task 3 · 选题助手

- [ ] 为未知编号、模型超时、手动模式和额度耗尽添加契约测试。
- [ ] 完成 web/app/api 下的匹配与解释接口，客户端按已审的 Catalog 渲染，保留手填路径，独立保存明示同意状态。离线用固定输入执行 90 个场景。
- [ ] 验证数据限制、重试路径、无密钥和有密钥模拟，记录真实服务待测事项。

### Task 4 · 打印和交付

- [ ] 先写 PDF 页数、中文和标识检查，验证多页清单、一页讨论单和长输入提示。
- [ ] 在 web/lib 加入本地导出，检查中文字体与说明，完成 database 导入、部署文件和试点流程。
- [ ] 依次运行 npm test、npm run typecheck、npm run build 和 npm run test:e2e。检查桌面、移动端、键盘、减少动态偏好、浏览器控制台，整理 DESIGN.md 和 README.md。
