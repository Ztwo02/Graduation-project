# 协作指南

感谢帮助同学找到具体、可行、有出处的毕设方向。提议新内容、修正出处或反馈问题时，请使用[仓库表单](https://github.com/Ztwo02/Graduation-project/issues/new/choose)。不必公开真实姓名、联系方式、学校证明、学生草稿或对话原文。权限、密钥和未公开材料不要放进 Issue、截图或提交记录。

## 改动前

从最新的 `main` 创建工作分支。一次提交处理一个可以独立解释的变化。修改网页前先查看 [AGENTS.md](AGENTS.md) 和 [DESIGN.md](DESIGN.md)。修订案例前先看[收录标准](docs/content-ops.md)。

- 新增项目须能在校方页面或作者明确说明毕业项目身份的原始资料中核对。原作事实、选题建议和行业观察分别维护。
- 如引用有争议，标明受影响的作品及方向编号，优先核查是否应暂停引用。只附公开来源与必要事实。
- 功能缺陷先补能复现的测试。演示优先使用虚构资料，本地筛选和模拟模型测试均不需要真实密钥。

## 提交规范

采用 [Conventional Commits 1.0.0](https://www.conventionalcommits.org/zh-hans/v1.0.0/)。本项目约定标题使用英文祈使句，格式为 `type(scope): summary`。标题控制在 50 个字符内，首字母小写，末尾无句号。需要说明原因、约束或验证方式时空一行再写正文，每行不超过 72 个字符。重大不兼容变更使用 `!` 和 `BREAKING CHANGE:` 说明迁移办法。

| 变更 | 标题示例 |
| --- | --- |
| 新增能力 | `feat(catalog): filter projects by resources` |
| 修复错误 | `fix(coach): ignore dates in duration estimates` |
| 补充测试 | `test(export): cover long Chinese titles` |
| 文档与发布 | `docs(pilot): explain the review rubric`、`chore(release): prepare v0.1.0` |

常用类型还有 `refactor`、`perf`、`build` 和 `ci`。范围可用 `catalog`、`exhibit`、`coach`、`workbench`、`export`、`pilot` 或其他直接相关的模块名。确有对应 Issue 时才使用 `Refs #编号` 或 `Closes #编号`。

## 本地验证

先按 [README](README.md#快速启动) 安装依赖，再根据实际改动运行检查。

```sh
npm run format:check
npm run typecheck
npm test
npm run eval
npm run eval:pilot
npm run eval:mentor
npm run eval:review
npm run eval:design
npm run register -- --check
npm run build
```

网页改动还需运行 `npm run test:e2e`。修改方向、练习或分周安排时运行 `npm run test:topics`。模型授权或推荐展示改动另跑 `npm run test:openai` 和 `npm run test:cloud`，两者都使用本机拦截的模拟响应，无需真实密钥。更改来源后用 `npm run register` 更新登记表并人工核对差异。有关浏览器、数据库和可选服务，参见[工程手册](docs/engineering.md)。

涉及实施指导时，按[内容核对说明](docs/content-ops.md)同时检查方案、表、接口、用例和虚构记录。运行 `npm run lab:db -- 方向编号 --repeat` 确认临时库行为。运行 `npm run samples:build` 可从 3338 服务重建模拟实施单。提交前核对演示标记、未勾选的文字，以及 PDF 中的链接与分页。不得提交本机工作台内容、真实证据或浏览器跟踪文件。

## 提交 Pull Request

说明受影响的用户、具体变化和已执行的检查。涉及界面时附带已脱敏的桌面和手机截图。涉及作品时附公开原题、材料类别和链接，注明哪些文字属于编辑独立设计的选题建议。明确写出未验证的环境或已知限制。
