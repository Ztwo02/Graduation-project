# 毕设指南针 · GradCompass

从一件真实毕业作品或自己的想法出发，把兴趣变成一个能验证的问题。计算机方向可以直接拆成功能、模块、数据和测试。再做一次小样，带着证据和问题去见导师。

**v0.8.0 · 开发分支，未发布**　[实施指导与本轮验收](docs/v0.8.0.md) · [正式版 v0.1.0](https://github.com/Ztwo02/Graduation-project/releases/tag/v0.1.0)

[快速启动](#快速启动) · [模拟实施单](output/design/study-room-01-build.pdf) · [技术方案样例](output/design/study-room-01.pdf) · [自己接入 API Key](docs/ai-setup.md) · [一页复盘单](output/pdf/study-room-01-review.pdf) · [行动方案样例](output/pdf/action-plan.pdf) · [作品拆解](output/preview/work.png) · [首周练习单](output/pdf/first-week.pdf) · [产品方案](output/pdf/product-plan.pdf) · [手机预览](output/preview/mobile.png) · [选题助手](output/preview/assistant.png) · [更新记录](CHANGELOG.md)

![网站桌面预览，毕业展以湘博寻宝记为首幅，青柠色查看作品按钮位于展画左下方](output/preview/desktop.png)

当前目录有 **36 件公开作品、72 个选题方向**，另列 3 个行业参考入口。25 件来自高校，11 件为作者公开自述。**展画与封面是 AI 策展配图**，真实项目的原题、作者、材料类型与链接均在“原作档案”。部分材料只有题名、报道或摘要。未获得原作图片转载许可，也未完成导师评估。

## 评审完了，第一行代码从哪里开始

[启动后打开预约冲突案例](http://127.0.0.1:3338/desk?tab=cs&direction=study-room-01)　·　[逐步练习](docs/v0.8.0.md)　·　[两页模拟实施单](output/design/study-room-01-build.pdf)　·　[Markdown](output/design/study-room-01-build.md)

假设 A 座已经有人约了 9:00–10:00。先问一个能运行的问题。把下一次申请从 10:00 提前到 9:59，程序会改变判断吗？

1. 点“用这个方向设计”，在“方案评审”后打开[实施指导](output/preview/build-overview.png)，点“起草全案表与接口”。已经有方案的同学也可以从“我的技术方案”继续。
2. 集中检查[全部表](output/preview/build-tables.png)和[全部接口](output/preview/build-calls.png)。同一座位会有多次预约，用预约号定位一行。确认时间按分钟计，接口拒绝重叠时能指出冲突编号。点[全案对照](output/preview/build-map.png)查看多表关联和模块读写关系。
3. 按模块[分批开发](output/preview/build-work.png)。先实现时段判断，再处理取消和重订。自己运行，记录实际返回、脱敏证据位置和判断。[未通过](output/preview/build-fail.png)就[安排返工](output/preview/build-repair-mobile.png)，只改一处，用原输入[复测](output/preview/build-retest.png)。
4. [本人确认本批验收](output/preview/build-sign-mobile.png)后，可继续下一批。随时可以[选择导出内容](output/preview/build-export.png)。实测记录和[证据位置](output/preview/build-check-mobile.png)分别勾选，核对后下载 Markdown 或打印为 PDF。

24 个方向都有[可试插的虚构记录](output/preview/build-fixtures.png)。装好项目依赖后，在项目目录运行 `npm run lab:db -- study-room-01 --repeat`，观察重复预约号被拦截。**主键唯一仍允许不同编号的时段重叠**，还要自己实现并测试时段规则。网站不运行学生代码，练习不会写入验收或发送给模型。

## 我的技术方案哪里有问题

[启动后试一次预约冲突评审](http://127.0.0.1:3338/desk?tab=cs&direction=study-room-01)　·　[手机查看一条意见](output/preview/review-ai-mobile.png)　·　[完整操作与使用边界](docs/v0.7.0.md)

例如，A 座在 9:00–10:00 已有预约。另一人请求 9:30–10:30，预期只写“输出正常”。无论程序接受还是拒绝，看起来都能算“正常”。把预期改成“拒绝本次申请，指出冲突的预约，原记录保持不变”。再把开始时间改成 10:00，核对约定的相邻时段能否放行。这两条都是测试计划，实际结果由学生运行程序后记录。

1. 点“用这个方向设计”，也可打开已有方案。在“测试用例”把第一条预期改成“输出正常”，再进“方案评审”。[本机检查](output/preview/assessment.png)会指出问题、影响、改法和验证办法。24 个方向各有一组独立的对照和补充用例。
2. 需要第二种意见时点“AI 评审”。选“测试覆盖”，在“测试用例”[逐项勾选](output/preview/review-fields.png)用例 1 的输入和预期，核对实际文字。未启用模型也能[在本机预演](output/preview/review-allowed-mobile.png)。启用后须另行核对[接收方与两项许可](output/preview/review-send-mobile.png)，只发送一次。
3. 点“预览改法”，[对照原文改写](output/preview/edited-field.png)再采纳。可随时跳过。到[修改记录](output/preview/assessment-changes.png)逐条撤回，或点[本机复查](output/preview/assessment-recheck-mobile.png)查看变化。AI 重评会带回所选字段，需重新核对当前内容和授权。

![技术评审演示，模型响应来自本机测试服务，非真实评测](output/preview/review-ai.png)

上图为**本机模拟回复**。外部模型默认关闭。学生的试做、导师问题、个人笔记、已完成任务和历史修改不会附带发送。已采纳的原值和改稿只在本机保留最近 20 条。导出时标记曾收到哪家服务的评审回复，采纳情况由本人补充。

## 计算机毕设，从哪一步开始

[启动后打开计算机毕设](http://127.0.0.1:3338/desk?tab=cs)　·　[看 24 个方向](docs/v0.6.0.md)　·　[读一份两页技术方案](output/design/study-room-01.pdf)　·　[下载 Markdown 底稿](output/design/study-room-01.md)

![左侧按技术方向浏览，右侧用相邻时段展示输入、处理模块和预期](output/preview/computing.png)

| 手头有什么 | 可以怎样开始 |
| --- | --- |
| 只知道想练哪种技术 | 从 12 件公开作品的 24 个编辑方向里挑一到三项。按技术、行业、时间、难度和设备筛选。把[冲突检测](http://127.0.0.1:3338/desk?tab=cs&direction=study-room-01)和[连续空档推荐](http://127.0.0.1:3338/desk?tab=cs&direction=study-room-02)加入[技术对比](output/preview/technical-compare.png)，看看哪种输入和验收方法更适合自己。 |
| 已经有题目 | 点[自拟题目](http://127.0.0.1:3338/desk?tab=cs#cs-new)，写下一句问题。[选一类技术](output/preview/own-topic-mobile.png)，再展开对应的拆解示例。参考作品可选，换方向只换提示，保留已写内容。 |
| 有旧的定制行动方案 | 在计算机方向的行动方案点“继续设计技术方案”。核对题目、个人考虑和判断依据，另存一份。原计划、试做观察和复盘单仍在原处。 |

例如，A 座已有 9:00 到 10:00 的预约。[首版](output/preview/modules.png)只做时段判断和取消后重订，同时抢座留待以后。设定[模块要读写的数据](output/preview/schema.png)，把开始时间从 10:00 改到 9:59，[写下两组预期](output/preview/cases.png)。再到“首周任务”选择先做哪一项，只采纳需要的建议。用例覆盖按已写的输入和预期计数，运行结果要自己测。

这一流程不要求 API Key，技术方案留在当前浏览器。完成后核对引用和 AI 使用说明，下载 Markdown 或用浏览器打印为 PDF。清理浏览器数据前请先导出。[手机浏览方向](output/preview/computing-mobile.png) · [手机填写测试](output/preview/cases-mobile.png)

## 先试一分钟，再决定要不要做这个题目

[启动网站](#快速启动)后，从“定制方案”点“先动手试一次”。没有安装环境也能看下表中的过程截图和复盘单。练习使用虚构材料，最近三次判断仅用于当页对照。换到另一练习或离开页面就清空。

| 可操作的练习 | 只改一件事 | 过程截图 | 一页 PDF 样例 |
| --- | --- | --- | --- |
| [自习室预约](http://127.0.0.1:3338/desk?tab=plan&lab=study-room-01) | A 座 10:00 交接。把下一场提前到 09:59，再只换成空闲的 B 座 | [电脑](output/preview/seat.png) · [手机](output/preview/seat-mobile.png) | [按分钟核对](output/pdf/study-room-01-review.pdf) |
| [文物折页](http://127.0.0.1:3338/desk?tab=plan&lab=xiangbo-02) | 问题留在第 3 面，把局部图从第 5 面移到第 4 面，再翻一次 | [图文对位](output/preview/fold.png) | [检查折缝](output/pdf/xiangbo-02-review.pdf) |
| [退货条款](http://127.0.0.1:3338/desk?tab=plan&lab=returns-01) | 假定是非质量原因退货。把“谁出运费”拆成“谁先付”和“谁最终承担” | [条款核对](output/preview/term.png) | [保留未说明项](output/pdf/returns-01-review.pdf) |

选定练习后点“用这个方向做方案”，核对自己的条件，选好对象和问题。上面三项可以直接在浏览器里改条件。全部 **144 个问题** 都有试做练习、空白表、复查提示和两次对照。

## 试做后，下一步怎么改

1. 在行动方案点“记录第 1 次试做”。[写下材料、预期和实际观察](output/preview/notebook.png)，选“符合预期”“与预期不同”“还不能判断”或“缺材料或许可”。只有自己做过的事才能写成观察。
2. 查看[针对困难的复查办法](output/preview/difference-mobile.png)。可以把建议写入空白的“准备怎么改”，再用自己的话修改。点“再记一次”，下一次会带上前次计划，观察栏留空。
3. 点“对照两次”，可以[在手机上](output/preview/comparison-mobile.png)任选两次。例子里手算与程序只在重叠一分钟时出现差异。先检查分钟精度，改完后拿同一对时段重试。

![同一座位的两次预约对照，注明预期、实际差异、下一次如何复查](output/preview/comparison.png)

4. 还想试就点“按计划再记一次”。要找导师讨论时，点“整理一页复盘单”，[逐条摘录或改写](output/preview/summarize.png)。记录改变了什么、两次观察、还不能说明什么、下一步和请导师确认的问题。[核对预览和出处](output/preview/review.png)后下载 PDF，自行分享。每对记录的草稿分开保存。
5. 讨论后在记录下方展开“和导师聊过了，记下反馈”。[约好的交付物](output/preview/pending.png)会显示在方案顶部，完成后可单独勾选。反馈、待办和未摘录的观察都留在本机。

## 还没想好题目，从哪一步开始

启动后进入[从零选题](http://127.0.0.1:3338/desk?tab=plan)，或从作品详情选择“改成我的选题”。整个流程在没有密钥时也能完成。以计算机专业的第一条示例为例。

1. **说说想法**　“我学计算机，会一点编程，想做校园自习室预约，只有四周，零预算。”
2. **确认条件**　核对技能、团队人数、时间、费用和能取得的资源。不能访谈时不选受访者。
3. **参考作品**　查看[推荐理由、原作和风险](output/preview/proposed.png)。先用固定时间做冲突检测。原作中的整套系统不需要跟着实现。
4. **确定问题**　把对象换成图书馆三楼。问“前一场刚好结束时，下一场能不能选？”[比较两个切口](output/preview/focus.png)，写下自己的判断依据。
5. **试一次**　假设 A 座 9 点到 10 点已被占用。分别试 9 点半、10 点开始的一小时预约。先写预期，再运行判断，把结果填进空表。能解释为什么前者冲突、后者能衔接，就有了一条可以给导师看的记录。

![图书馆三楼预约练习，行动方案列出今天要做的两次测试和可核对的完成标志](output/preview/action.png)

[电脑填写想法](output/preview/planner.png) · [手机开始](output/preview/planner-mobile.png) · [手机行动方案](output/preview/action-mobile.png) · [交互练习](output/preview/trial.png) · [手机查看判断理由](output/preview/trial-mobile.png) · [分周进度](output/preview/timeline.png) · [勾选后接着做第二周](output/preview/next-step.png)

| 用哪种技能试 | 今天只验证一个问题 | 行动方案 | 空白记录表 |
| --- | --- | --- | --- |
| [计算机 · 编程](output/preview/trial-mobile.png) | 同一座位的两段预约首尾相接，是否冲突？ | [预约边界 PDF](output/pdf/action-plan.pdf) | [时间对照 CSV](output/templates/study-room-01.csv) |
| [设计 · 排版](output/preview/fold-trial.png) | 只露出相邻两面，还能同时看到问题和瓷碗局部吗？ | [折页观察 PDF](output/pdf/fold-action.pdf) | [折页检查 CSV](output/templates/xiangbo-02.csv) |
| [经管 · 表格](output/preview/returns-trial.png) | 店铺承诺下单包邮，能推出退货运费也由商家承担吗？ | [运费说明 PDF](output/pdf/returns-action.pdf) | [条款对照 CSV](output/templates/returns-01.csv) |

72 个方向各有两种可验证的问题。每道题都配有第一次试做、示例判断、空表和第二周复查。练习情境均为虚构，不能作为调研结果。定制方案保存在当前浏览器中，换个思路可以另存一版。试做笔记只在本机使用。带到讨论单时可选择更新哪些字段。

## 从一件作品找到两种做法

打开[《湘博寻宝记》](http://127.0.0.1:3338/works/xiangbo)。看一件藏品如何变成线索，再决定自己想做可点击的关卡，还是用折页的展开顺序引导观察。两种做法都需要另选有出处的材料。

| 你的选择 | 第一周可以试什么 | 根据什么判断 |
| --- | --- | --- |
| [解谜交互](http://127.0.0.1:3338/works/xiangbo?direction=xiangbo-01#direction) | 画三张线索卡，试着答对、答错和查看提示 | 遮住文物图仍能猜对的线索需要重写 |
| [折页观察](http://127.0.0.1:3338/works/xiangbo?direction=xiangbo-02#direction) | 画六个矩形，在相邻两面安排问题和局部图 | 读到问题能否同时看到局部，答案会不会提前露出 |

![选择折页观察后，右侧显示最小范围、成果和第一周的三步小样](output/preview/study.png)

[手机选择方向](output/preview/study-mobile.png) · [手机查看小样](output/preview/exercise.png) · [可打印的首周练习单](output/pdf/first-week.pdf) · [改成一件陶碗的导师讨论单](output/pdf/fold-brief.pdf)

- 想读原型或方法，可以筛选 [10 篇论文全文](http://127.0.0.1:3338/?record=fulltext#exhibits) 或 [11 个作者项目仓库](http://127.0.0.1:3338/?record=repository#exhibits)。例如[专业开放日原型图](https://essay.utwente.nl/fileshare/file/107984/RendonFelix_BA_EEMCS.pdf#page=24)和[小程序商城的成品展示](https://github.com/tjs5945111/Graduation-project/tree/master/%E6%88%90%E5%93%81%E5%B1%95%E7%A4%BA)。校方作品展、报道、摘要和题名公示分别标明。
- 在一件作品内可以对比两个方向。“我想怎么改”按方向写入本机草稿。复制链接只包含公开编号，其他人需要能访问同一站点。页面中的选题、小样和导师问题由编辑拟定，需由学生自己验证。

### 四周能先验证什么

每个专业与行业组合各有四件原作、八个方向。下表是九个四周练习示例，均按已有电脑和基本技能、单人、零额外支出估算。学生可以用自拟样例或公开材料验证一个小问题，无需访谈、到场、专用设备或企业数据。完整毕设的工作量和证据要求仍须请导师判断。

| [行业对照预览](output/preview/industry.png) | 计算机与软件 | 设计与创意 | 经济与管理 |
| --- | --- | --- | --- |
| 文旅文博 | 对比两种景区客流预测方法 | 给传统工序做手机图解 | 核对漫游路线的行前信息 |
| 零售电商 | 验算满减分摊 | 设计两版咖啡菜单 | 对比退货运费说明 |
| 教育校园 | 测试座位预约的时间冲突 | 核对校园月历缩图 | 记录招生网页查找步骤 |

[核对原作与证据范围](docs/source-register.md) · [查看首年路线](docs/roadmap.md)

## 从明确的时间限制开始

启动本机服务后，可以按下面的步骤体验。未运行服务时，可直接查看仓库里的截图和 PDF。

1. 打开[四周零预算作品展](http://127.0.0.1:3338/?plan=month#exhibits)。选择[设计与创意 × 零售电商](http://127.0.0.1:3338/?plan=month&field=design&industry=retail#exhibits)，核对[七点咖啡的原作档案](http://127.0.0.1:3338/works/coffee#source)。原作讲产地插画，衍生练习研究杯型与总价。
2. 在作品展点击“带入选题助手”。把时间改成一周并确认，查看[还差几周](output/preview/gap.png)。点击“按 4 周试算”，检查保留的限制，再次确认后查看[匹配结果](output/preview/assistant.png)。
3. 点击“写讨论单”，检查[首周安排与导师问题](output/preview/brief.png)，补上“我的不同之处”，导出[四周菜单练习样例](output/pdf/four-week-brief.pdf)。已有草稿时，可对照计划，仅更新“时间与资源”，也可保留原稿。
4. 试试[行业探索](http://127.0.0.1:3338/industries?industry=retail)，看同一笔钱在下单、选规格和退货时分别有哪些问题。收藏喜欢的原作，进入[灵感清单](http://127.0.0.1:3338/desk?tab=saved)写笔记，最多选三个方向加入[对比](http://127.0.0.1:3338/desk?tab=compare)。

另有校园主题[灵感清单](output/pdf/inspiration-list.pdf)和[一页导师讨论单](output/pdf/mentor-brief.pdf)。所有样例均为虚构练习，没有真人试用数据。

## 快速启动

需要 Node.js 22.14 以上和 npm，建议使用 Node.js 24。以下命令将项目克隆到独立目录。若已下载源码或进入了项目根目录，从 `npm ci` 开始运行即可。

```sh
git clone --branch feature/v0.8.0 https://github.com/Ztwo02/Graduation-project.git grad-compass
cd grad-compass
npm ci
npm run build
npm start -- -p 3338
```

浏览器打开 [http://127.0.0.1:3338](http://127.0.0.1:3338)。若本机预览已经运行，可直接打开。修改代码时停止原进程，改用 `npm run dev -- -p 3338`。切换端口或浏览器会进入不同的本地存储空间。

默认使用随代码交付的内容，AI 选题面板显示“本地条件匹配”。不需要登录、密钥、Docker 或外部数据库。联网仅在安装依赖、主动核对外部来源或明确启用外部服务时需要。模型接入、可选 PostgreSQL、版本恢复和 Docker 请按[工程手册](docs/engineering.md)操作。不要将本机服务直接暴露到外网。

### 可选的 AI 追问

在符合服务地区和学校要求的环境中，负责人可以按[配置指南](docs/ai-setup.md)在服务端配置自己的 API Key。OpenAI 使用官方 TypeScript SDK 和 Agents SDK，另保留百炼北京区千问。两家各自授权，失败后回到本地规则。中国内地目前未列入 [OpenAI 服务地区清单](https://developers.openai.com/api/docs/supported-countries)，本机演示默认关闭外部模型。

学生确认后，第一轮从满足条件的真实方向中提出一个建议和追问。第二轮结合学生自己的对象与回答再缩小范围，是否采纳由学生决定。这两轮都不读取试做笔记、练习答案或讨论单。当前没有本地模型依赖。

试做后的“请 AI 帮我复查”要**单独核对、逐次同意**。可看[手机发送预览](output/preview/review-consent-mobile.png)（本机模拟服务截图）。模型看到的是公开选题、所选情况和另写的一句疑问（可留空，最多 72 字）。个人方案、试做材料和结果、两次对照、导师意见及复盘单不会随请求发送。建议供核对，模型不改写学生的记录。不开启服务也能完整走完复盘和导出。

## 继续推进

| 谁需要 | 从哪里开始 |
| --- | --- |
| 负责人 | [产品定位](PRODUCT.md)、[首年路线与投入](docs/roadmap.md)、[GitHub 调研与取舍](docs/research.md) |
| 内容编辑与导师 | [作品与证据登记](docs/source-register.md)、[72 项导师复核单](pilot/faculty-review.md)、[收录、复核与撤回](docs/content-ops.md)、[待复核线索](docs/held-sources.json) |
| 试点负责人 | [八周试点与导师评分表](docs/pilot.md)、[空白统计模板](pilot/README.md)、[从本机到线上](docs/readiness.md) |
| 设计与前端 | [项目技能路由](AGENTS.md)、[视觉与交互规范](DESIGN.md)、[展画来源与生成提示](docs/image-prompts.json) |
| 开发与验证 | [工程与运行](docs/engineering.md)、[本轮验证](docs/v0.8.0.md)、[v0.7.0 记录](docs/v0.7.0.md)、[v0.6.0 记录](docs/v0.6.0.md)、[v0.5.0 记录](docs/v0.5.0.md)、[v0.4.0 记录](docs/v0.4.0.md)、[v0.3.0 记录](docs/v0.3.0.md)、[v0.2.0 记录](docs/v0.2.0.md)、[首版验收](docs/verification.md)、[首版实施计划](docs/superpowers/plans/2026-12-15-grad-compass.md) |

## 常用检查

| 命令 | 作用 |
| --- | --- |
| `npm test` | 目录、素材、工作台、模型边界、PDF、数据库、反馈计算 |
| `npm run eval` | 90 个条件筛选场景、18 个个性化推导场景和 5 项复盘评估 |
| `npm run eval:design` | 在本机查看一份虚构评审材料及人工判据。可换用 `npm run eval:design -- units` 练习核对元与分 |
| `npm run eval:pilot` | 离线回放 30 条虚构对话，默认不向外部模型发请求 |
| `npm run typecheck`、`npm run format:check` | 类型及格式 |
| `npm run test:e2e` | 本机 Chrome 桌面与窄屏模拟，含触控、键盘、无障碍规则与下载。默认使用或启动 3338 服务 |
| `npm run test:topics` | 在四种屏宽间轮换，逐个试做 144 个问题，另验 24 份技术方案的读写、预览和导出、24 组反例的采纳、复查与撤回及 24 条实施路径。测试拦截模型请求 |
| `npm run lab:db -- faculty-01` | 在空白内存库试插虚构课题与申请。附加 `--repeat` 重复写入，附加 `--sql` 只显示示例 SQL |
| `npm run samples:build` | 用本机 3338 服务演示失败、返工和复测，重建选择性导出的实施单 PDF 与 Markdown |
| `npm run samples:design` | 使用本机 3338 预览和独立的 Chrome 会话重建预约示例 PDF 与 Markdown |
| `npm run ai:check`、`npm run eval:mentor` | 检查配置、预演一条选题。默认不调用外部服务 |
| `npm run eval:review` | 从 12 个合成场景中回放一条复盘，默认本地执行。例如 `npm run eval:review -- xiangbo-02 blocked` |
| `npm run test:openai`、`npm run test:cloud` | 先完成生产构建。OpenAI 使用 3341、3343 端口，千问使用 3340 端口。使用测试密钥和本机拦截的模拟响应 |
| `npm run register -- --check` | 比较来源登记表与当前目录。内容更新后用 `npm run register` 重新生成 |
| `npm run check:sources` | 联网复核已登记的公开链接。需要人工核对内容和授权 |
| `npm run plan:pdf` | 从[可编辑的打印版方案](docs/product-brief.html)和本地截图生成六页 A4 方案，需 Chrome 或 Playwright Chromium |
| `npm run samples` | 重建十一份学生示例与三张 CSV。用 `-- --reviews-only` 只更新三份复盘单，用 `-- --actions-only` 仅更新行动方案和空表，或 `-- --four-week-only` 更新菜单样例 |
| `npm run pilot:summary` | 默认读取空表。真实试点记录置于 .local，详见试点目录 |

macOS 优先使用本机 Google Chrome。其他环境可设置 `CHROME_PATH` 或先用 `npx playwright install chromium` 安装测试用 Chromium。为确保验收针对生产构建，启动网站后指定 `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3338 npm run test:e2e`。

## 反馈与贡献

提交前请读[协作指南](CONTRIBUTING.md)。如果发现原作链接错误或归属问题，请在 [Issues](https://github.com/Ztwo02/Graduation-project/issues/new/choose) 中提供公开作品编号与可核对的出处。请勿公开提交学生身份、未发表材料、访问令牌或私人联系方式。

## 使用范围

试点面向中国内地本科生和导师。先完成专业审阅与受控可用性测试，再根据实际结果决定是否开放邀请。现阶段没有对外账户、远程发放邀请或实际招生。共用电脑时，先导出个人文件，再清空本机工作台并清理下载记录。注意页面中的临时保存提醒，若无法确认清除，先关闭相关标签页并清理本站数据。学生应自行完成研究与写作，按院系规定记录 AI 使用情况。网站不提供代写、成品出售、学校认证或答辩保证。

项目目前未指定统一开源许可证。目录所引作品、代码与论文的使用范围以原作者和发布机构的授权为准。随附字体的许可见 [Ma Shan Zheng](web/public/fonts/MaShanZheng-OFL.txt) 和 [Noto Sans SC](web/public/fonts/NotoSansSC-OFL.txt)。
