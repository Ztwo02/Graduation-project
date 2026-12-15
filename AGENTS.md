# AGENTS.md — 前端 UI 与动态交互技能路由规范

本文件定义当前项目四类已安装技能（`impeccable`、`emil-design-eng`、`gsap-skills`、`json-render`）的职责边界、触发条件与冲突优先级。

执行任何前端 UI、交互动效或动态组件任务前，Agent 必须先按本规范确定主导技能，并在回复开头用一句话声明当前选用的技能及原因（例如 `[Skill Routing] 使用 impeccable (layout) 调整页面层级，暂不引入动效技能`）。

## 1. 技能职责与触发边界

| 技能名称 | 核心角色 | 必须触发的场景（Trigger） | 禁止触发的场景（Exclude） |
| --- | --- | --- | --- |
| **`impeccable`** | 视觉体系、布局与品控总控 | 新建页面/改版重构、制定或维护 `PRODUCT.md` / `DESIGN.md`、排版与配色层级、去“AI 味”做减法（`critique`/`quieter`/`distill`）、无障碍与响应式体检（`audit`/`polish`） | 精细化组件微交互手感调优（交由 `emil-design-eng`），复杂滚动叙事时间轴（交由 `gsap-skills`） |
| **`emil-design-eng`** | 产品级微交互与动效手感 | 按钮按压反馈、Modal/Drawer/Popover/Dropdown/Tab/Toast 过渡、手势拖拽、可打断 CSS Transition、缓动曲线与时长调校、排查动效卡顿或拖沓 | 决定整页视觉风格、配色或信息架构，长页面滚动吸顶（Pin）与视差叙事分镜 |
| **`gsap-skills`**（含 `gsap-core`、`gsap-scrolltrigger` 等子技能） | 官网级滚动叙事与复杂时间轴 | Landing Page / 发布页 / 作品集的 `ScrollTrigger` 滚动联动、Pin 吸顶、视差、4 个以上元素的多段 Timeline 精密编排、React/Vue 中 GSAP 生命周期清理 | 后台管理系统、数据看板、表单交互、普通悬浮/弹窗过渡（禁止为简单交互引入 GSAP） |
| **`json-render`**（含 `core`、`react`、`json-render-shadcn` 等子技能） | 运行时生成式 UI 架构 | AI 对话流式输出结构化 JSON 并实时渲染为交互组件、定义 Catalog / Schema / System Prompt 白名单、注册前端受控渲染器 | 常规静态页面开发、纯视觉样式美化、纯动画编排 |

## 2. 冲突优先级矩阵（Conflict Resolution）

1. **视觉系统、排版、色彩、留白与信息层级**  
   `DESIGN.md`（若存在） > `impeccable` > `json-render` > `emil-design-eng` > `gsap-skills`。`json-render` 渲染出的动态组件必须复用项目既有的设计 Token 与组件样式，不得自行发明脱离 `DESIGN.md` 的配色或圆角阴影。
2. **产品级 UI 微交互与组件过渡（工具/SaaS/后台/通用组件）**  
   `emil-design-eng` > `impeccable` > `gsap-skills`。当 `emil-design-eng` 已安装时，涉及组件微动效一律优先遵循 `emil-design-eng`，跳过 `/impeccable animate`，避免两套动效时长与曲线规则互相打架。
3. **滚动驱动分镜与多阶段复杂时间轴（营销页/展示页）**  
   `gsap-skills` > `emil-design-eng` > `impeccable`。同一 DOM 元素上禁止混用 CSS Transition 与 GSAP Tween 同时控制同一个变换属性（如 `transform` / `opacity`）。页面级滚动分镜由 GSAP 控制外层容器，内部按钮与弹窗微交互由 CSS/Motion 独立控制。
4. **AI 运行时动态 UI（Generative UI）**  
   `json-render` 管结构与数据契约，`impeccable` 管组件视觉，`emil-design-eng` 管流式挂载过渡。先用 `json-render` 锁定 Catalog Schema 与安全渲染边界，再按 `DESIGN.md` 样式化注册组件，最后仅对流式新增卡片与状态切换补充克制过渡，禁止破坏流式布局稳定性。
5. **无障碍、性能与减弱动态偏好（兜底红线）**  
   `impeccable audit` 与 `emil-design-eng` 性能红线 > 一切装饰性动效。所有动效必须尊重 `prefers-reduced-motion`。禁止对触发布局重排的 CSS 属性（如 `width`、`height`、`top`、`left`）做高频动画。高频键盘操作与核心生产力路径默认不加拖慢响应的动画。

## 3. 标准开发流水线

跨阶段的大型任务按以下三步串联，不在同一轮提示词里混用全部四个技能。

- Phase 1 定骨架与视觉基调（仅 `impeccable`）。先对齐 `PRODUCT.md` / `DESIGN.md`（或执行 `init` / `shape` / `document`），完成静态结构与视觉层级。初版杂乱或带有模板味时先跑 `critique` 与 `quieter` 做减法。
- Phase 2 按页面性质注入动态能力，按需单选或清晰分区。工具、控制台、Web App 用 `emil-design-eng` 打磨微交互与组件状态过渡。官网、落地页、展示页用 `gsap-skills` 实现滚动叙事，细节按钮与浮层交给 `emil-design-eng`。AI 动态界面用 `json-render` 搭建 Catalog 与流式渲染链路。
- Phase 3 回到 `impeccable`。动态功能稳定后，运行 `impeccable audit` 排查对比度、键盘焦点、小屏适配与性能，最后执行 `polish` 收尾。若项目动效较重，可额外用 `emil-design-eng` 复查可打断性与流畅度。

## 4. Agent 执行硬约束

- 禁止静默引入重依赖。纯 CSS 过渡即可满足 `emil-design-eng` 标准时，不得擅自安装 `gsap` 或其他动画库。
- 单轮单焦点。一次代码修改尽量聚焦单一职责，先把静态布局改干净再优化 Modal 动效，布局未定稿前不写复杂 GSAP 时间轴。
- 显式声明偏离。用户显式点名了与本规范冲突的技能时以用户当前指令为准，并在回复中简要提示潜在的体积或体验权衡。
