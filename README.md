# 毕设指南针 · GradCompass

从能查到出处的毕业作品出发，用自己的时间、技能和可获得的材料，选出一个能和导师讨论的问题。

**v0.1 本机演示**　[打开作品展](http://127.0.0.1:3338)　[看手机布局](output/preview/mobile.png)　[六页产品方案](output/pdf/product-plan.pdf)　[首年路线](docs/roadmap.md)　[查公开来源](docs/source-register.md)

![网站桌面预览，毕业展以湘博寻宝记为首幅，青柠色查看作品按钮位于展画左下方](output/preview/desktop.png)

首版包括 18 件有公开出处的作品、18 个独立设计的选题方向和 3 个行业参考入口。13 件来自高校，5 件为作者公开自述。**展画与封面是 AI 策展配图**，真实项目的原题、作者、材料类型与链接均在“原作档案”。部分材料只有题名、报道或摘要。未获得原作图片转载许可，也未完成导师评估。

## 三分钟试用

1. 在[作品展](http://127.0.0.1:3338)翻看四件精选作品，打开[湘博寻宝记](http://127.0.0.1:3338/works/xiangbo)，比较“原作档案”和“从这件作品出发”两部分。
2. 点击“围绕这件作品选题”，输入“我学设计，还有八周，预算为零”。检查专业、行业和资源，确认后可以对比两个可行方向。把时间改成一周，看看系统如何解释空结果。
3. 在[行业探索](http://127.0.0.1:3338/industries?industry=campus)换到教育校园，对照三个专业处理同一问题的方法。点击书签收藏一两件，进入[灵感清单](http://127.0.0.1:3338/desk?tab=saved)记下值得借鉴的做法。
4. 最多选三个方向加入[对比](http://127.0.0.1:3338/desk?tab=compare)，选中一个写[导师讨论单](http://127.0.0.1:3338/desk?tab=brief&direction=view-campus-01)。补上“我的不同之处”和“想请导师确认”。先在网页编辑，再分别导出两种 PDF。

可直接查看两份学生示例。[灵感清单](output/pdf/inspiration-list.pdf)收纳六条校园主题参考和个人笔记，[一页导师讨论单](output/pdf/mentor-brief.pdf)将活动地图缩小到一校区、三栋楼、自编活动和报名截止时间。样例采用虚构练习输入，没有真人试用数据。

## 运行项目

在独立目录 `grad-compass` 下操作，需 Node.js 22.14 以上和 npm。已安装依赖的工作区可直接启动。全新副本首次运行时执行以下命令。

```sh
npm ci
npm run build
npm start -- -p 3338
```

浏览器打开 [http://127.0.0.1:3338](http://127.0.0.1:3338)。若本机预览已经运行，可直接打开。修改代码时停止原进程，改用 `npm run dev -- -p 3338`。切换端口或浏览器会进入不同的本地存储空间。

默认使用随代码交付的内容，AI 选题面板显示“本地条件匹配”。不需要登录、密钥、Docker 或外部数据库。联网仅在安装依赖、主动核对外部来源或明确启用外部服务时需要。模型接入、可选 PostgreSQL、版本恢复和 Docker 请按[工程手册](docs/engineering.md)操作。不要将本机服务直接暴露到外网。

## 继续推进

| 谁需要 | 从哪里开始 |
| --- | --- |
| 负责人 | [产品定位](PRODUCT.md)、[首年路线与投入](docs/roadmap.md)、[GitHub 调研与取舍](docs/research.md) |
| 内容编辑与导师 | [作品与证据登记](docs/source-register.md)、[18 项导师复核单](pilot/faculty-review.md)、[收录、复核与撤回](docs/content-ops.md)、[待复核线索](docs/held-sources.json) |
| 试点负责人 | [八周试点与导师评分表](docs/pilot.md)、[空白统计模板](pilot/README.md)、[从本机到线上](docs/readiness.md) |
| 设计与前端 | [项目技能路由](AGENTS.md)、[视觉与交互规范](DESIGN.md)、[展画来源与生成提示](docs/image-prompts.json) |
| 开发与验证 | [工程与运行](docs/engineering.md)、[测试结果与范围](docs/verification.md)、[实施计划](docs/superpowers/plans/2026-12-15-grad-compass.md) |

## 常用检查

| 命令 | 作用 |
| --- | --- |
| `npm test` | 目录、素材、工作台、模型边界、PDF、数据库、反馈计算 |
| `npm run eval` | 九类交叉位置的 90 个带答案筛选场景 |
| `npm run eval:pilot` | 离线回放 30 条虚构对话，默认不向外部模型发请求 |
| `npm run typecheck`、`npm run format:check` | 类型及格式 |
| `npm run test:e2e` | 本机 Chrome 桌面与窄屏模拟，含触控、键盘、无障碍规则与下载。默认使用或启动 3338 服务 |
| `npm run test:cloud` | 先完成生产构建，保持 3340 空闲。使用纯测试密钥和本机拦截的模型响应 |
| `npm run register -- --check` | 比较来源登记表与当前目录。内容更新后用 `npm run register` 重新生成 |
| `npm run check:sources` | 联网复核已登记的公开链接。需要人工核对内容和授权 |
| `npm run plan:pdf` | 从[可编辑的打印版方案](docs/product-brief.html)和本地截图生成六页 A4 方案，需 Chrome 或 Playwright Chromium |
| `npm run samples` | 重建 output/pdf 内两份示例文件 |
| `npm run pilot:summary` | 默认读取空表。真实试点记录置于 .local，详见试点目录 |

macOS 优先使用本机 Google Chrome。其他环境可设置 `CHROME_PATH` 或先用 `npx playwright install chromium` 安装测试用 Chromium。为确保验收针对生产构建，启动网站后指定 `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3338 npm run test:e2e`。

## 使用范围

试点面向中国内地本科生和导师。先完成专业审阅与受控可用性测试，再根据实际结果决定是否开放邀请。现阶段没有对外账户、远程发放邀请或实际招生。共用电脑时，先导出个人文件，再清空本机工作台并清理下载记录。注意页面中的临时保存提醒，若无法确认清除，先关闭相关标签页并清理本站数据。学生应自行完成研究与写作，按院系规定记录 AI 使用情况。网站不提供代写、成品出售、学校认证或答辩保证。
