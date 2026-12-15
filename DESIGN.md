---
name: "毕设指南针"
description: "大幅封面引导浏览，选题助手随时可从右侧打开。"
colors:
  lime: "#cdf84d"
  green: "#405509"
  hint: "#f2facf"
  ink: "#191b19"
  paper: "#fff"
  muted: "#60635f"
  wash: "#f5f6f3"
  line: "#e2e4df"
  edge: "#d4d7d0"
  ink-hover: "#353a31"
  lime-hover: "#defe84"
  page-button: "#06100cb8"
  page-button-hover: "#06100ce3"
  danger: "#a52b21"
  error-text: "#9b360e"
  error-surface: "#fff0e7"
typography:
  display:
    fontFamily: "Exhibit, -apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", system-ui, sans-serif"
    fontSize: "clamp(65px, 6.4vw, 96px)"
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: "-0.026em"
  display-long:
    fontFamily: "Exhibit, -apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", system-ui, sans-serif"
    fontSize: "clamp(40px, 5.95vw, 93px)"
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: "-0.026em"
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", system-ui, sans-serif"
    fontSize: "clamp(30px, 3vw, 50px)"
    fontWeight: 650
    lineHeight: 1.32
    letterSpacing: "-0.024em"
  section:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", system-ui, sans-serif"
    fontSize: "clamp(22px, 1.95vw, 30px)"
    fontWeight: 650
    lineHeight: 1.32
    letterSpacing: "-0.024em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", system-ui, sans-serif"
    fontSize: "clamp(17px, 1.32vw, 22px)"
    fontWeight: 650
    lineHeight: 1.32
    letterSpacing: "-0.015em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  reading:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.9
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 560
    lineHeight: 1.35
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  round: "14px"
  round-small: "11px"
  field: "10px"
  search: "12px"
  dialog: "18px"
  pill: "999px"
  circle: "50%"
spacing:
  gutter: "clamp(24px, 4.45vw, 94px)"
  gutter-small: "clamp(16px, 4.6vw, 24px)"
  column-gap: "clamp(18px, 1.65vw, 32px)"
  row-gap: "clamp(28px, 2.7vw, 48px)"
  in: "28px"
  in-small: "20px"
  action-gap: "12px"
  choice-gap: "10px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 19px"
  button-primary-hover:
    backgroundColor: "{colors.ink-hover}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 19px"
  button-secondary-hover:
    backgroundColor: "{colors.wash}"
  button-secondary-pressed:
    backgroundColor: "{colors.hint}"
    textColor: "{colors.green}"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 19px"
  button-exhibit:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
  button-exhibit-hover:
    backgroundColor: "{colors.lime-hover}"
  button-ai:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
  button-ai-hover:
    backgroundColor: "{colors.ink-hover}"
  button-page:
    backgroundColor: "{colors.page-button}"
    textColor: "{colors.paper}"
    rounded: "{rounded.circle}"
    size: "42px"
  button-page-hover:
    backgroundColor: "{colors.page-button-hover}"
  choice:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 15px"
  choice-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  work-card:
    typography: "{typography.title}"
    textColor: "{colors.ink}"
  work-image:
    backgroundColor: "{colors.wash}"
    rounded: "{rounded.round}"
  main-nav:
    height: "74px"
    backgroundColor: "{colors.paper}"
  search-field:
    backgroundColor: "{colors.wash}"
    rounded: "{rounded.search}"
    padding: "6px 7px 6px 16px"
  search-panel:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.dialog}"
    width: "min(605px, 94vw)"
    padding: "10px 28px 28px"
  filter-panel:
    backgroundColor: "{colors.paper}"
    width: "min(446px, 100vw)"
    height: "100dvh"
  coach-panel:
    backgroundColor: "{colors.paper}"
    width: "min(500px, 100vw)"
    height: "100dvh"
  brief-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "11px 13px"
  form-error:
    backgroundColor: "{colors.error-surface}"
    textColor: "{colors.error-text}"
    rounded: "{rounded.field}"
    padding: "10px 13px"
---

# Design System: 毕设指南针

## Overview

**Creative North Star: "沉浸式毕业作品展"**

第一眼就能看见一件具体的作品。宽屏把画面主体留在右侧，左侧的暗部放书法题名、出处和一句简介。手机把主体移到上方，题名与操作落在下方。读者决定什么时候换一件。

进入作品列表后，纸白底、墨黑字和细分隔线让不同专业的封面并排出现。学生可以直接看原作档案，也可以带着当前作品打开右侧的选题助手。比较方向、写讨论单时，界面为阅读和填写留出空间。

**Key Characteristics:**

- 通栏展示精选作品，每次显示一件，手动翻页。
- 图下排标题与署名，明确标注 AI 策展配图并提供原作链接。
- 青柠黄标出看作品的入口、当前进度和收藏状态。
- 助手按需打开，保留本地匹配和手动选条件的入口。

## Colors

全站使用浅色界面。画面的浓淡随作品变化，阅读区始终保留白底和深色正文。

### Primary

- **青柠黄**（`#cdf84d`）用于精选区的「查看作品」、当前页进度、已收藏书签底色和导航里的 AI 图标。
- **青柠悬停**（`#defe84`）用于精选区的查看按钮。

### Secondary

- **橄榄绿**（`#405509`）用于浅色提示中的文字和部分文字链接的悬停色。
- **浅青柠**（`#f2facf`）用于助手模式、提示消息和已选的次操作。

### Neutral

- **墨黑**（`#191b19`）用于标题、正文、主按钮底色、当前分类和导航下划线。
- **纸白**（`#fff`）用于页面、导航、对话框和工作台表单的底色。
- **说明灰**（`#60635f`）用于署名、来源、辅助文字以及输入框占位文字。
- **灰白**（`#f5f6f3`）用于搜索框、笔记、参考作品和讨论单侧栏。
- **分隔灰**（`#e2e4df`）用于列表行、面板分区和正文段落之间的细线。
- **边框灰**（`#d4d7d0`）用于白底按钮和输入框的边线。
- **墨黑悬停**（`#353a31`）用于主按钮和导航里的 AI 选题按钮。
- **深墨绿半透明底**（`#06100cb8`）用于精选区的上一件和下一件按钮。
- **深墨绿悬停**（`#06100ce3`）用于指针悬停时的翻页按钮底色。

### 状态色

- **警示红**（`#a52b21`）用于清除确认按钮、超限计数和无效输入框边线。
- **深赭**（`#9b360e`）用于表单与导出错误说明。
- **杏白**（`#fff0e7`）用于错误说明的底色。

**The 青柠色与底色 Rule.** 青柠底上用墨黑字。白底上的绿色说明用橄榄绿，精选封面上的焦点轮廓用青柠黄。

## Typography

**精选题名**使用自托管的 Exhibit（Ma Shan Zheng 子集，400）。页面预载 `/fonts/exhibit.woff2`，字体加载期间沿用正文回退字体。四件精选作品都启用 `.brush`，《镜头里的目的地》还使用 `.long-title`。

**正文和控件**沿用 `--sans`。中文优先使用苹方、冬青黑体、微软雅黑或 Noto Sans CJK SC。页码和计数使用等宽数字。字号根据用途和可用宽度变化，标题采用平衡换行。

### Hierarchy

| 用途 | 宽屏字号 | 字重 | 行高与字距 |
| --- | --- | --- | --- |
| 精选题名 | 65–96px，长题名 40–93px | 400 | 1.18，−0.026em |
| 详情标题 | 30–50px | 650 | 1.32，−0.024em |
| 分区标题 | 22–30px | 650，探索作品为 710 | 1.32，−0.024em |
| 网格作品名 | 17–22px | 650 | 1.32，−0.015em |
| 正文与作品说明 | 16px 与 17px | 400 | 分别为 1.55 与 1.9 |
| 默认按钮与网格署名 | 14px | 560 与 400 | 分别为 1.35 与 1.55 |

屏宽不超过 590px 时，精选题名为 45–65px，长题名为 36–65px，两者行高均为 1.1。作品网格标题和署名分别为 15px 和 12px。指南正文最长 44em，详情分区正文最长 46em。

**The 精选题名 Rule.** 书法字只用于精选封面的作品名。更换题名时核查每个字的字形、换行和手机上的控件位置。

更新精选名单时，同步检查 [精选组件](web/components/exhibit.tsx) 和 [字体子集脚本](scripts/prepare-fonts.py)。补字与字体许可见[工程说明](docs/engineering.md)。

## Layout

导航和展览网格使用同一居中容器，最大宽度 1660px。精选画面铺满视口宽度，内部文字与翻页工具沿容器排布。左右边距为 `clamp(24px, 4.45vw, 94px)`，屏宽不超过 945px 时为 4vw，不超过 620px 时为 `clamp(16px, 4.6vw, 24px)`。

| 区域 | 宽屏 | 收窄时的变化 |
| --- | --- | --- |
| 顶部导航 | 吸顶，高 74px | ≤1130px 收起搜索文字，≤945px 改用菜单并降至 65px，≤620px 高 60px |
| 精选作品 | 最小高度随视口在 422–614px 之间变化，文案占 49% | ≤1050px 最小高度 402px，≤860px 为 384px，≤590px 改为竖向构图 |
| 探索作品 | 4 列，列距 18–32px，行距 28–48px | ≤1050px 为 3 列，≤860px 专业选择另起一行，≤700px 为 2 列，行列距 26px 和 16px，≤590px 收至 24px 和 12px |
| 详情与指南 | 详情最宽 1410px，图文比例 1.22∶1。指南最宽 1250px，目录在左 | ≤1040px 详情图文等宽，≤800px 改为单列，目录回到正文上方 |
| 工作台 | 最宽 1320px，对比按 3 列对齐，讨论单与侧栏为 1.95∶1 | ≤940px 收藏笔记独占一行，≤750px 对比和编辑器改为单列，侧栏跟随正文 |

小屏精选区（≤590px）使用 `min-height: clamp(460px, 115vw, 511px)`。简介最少占两行（`2lh`），底部预留 75px，避免切换时操作位置跳动。画面从上方裁切，默认图高占 72%，旅行题材占 50% 并向下淡出。≤365px 时配图说明省去「全站」，≤340px 时可分行显示。

## Elevation & Depth

主页网格平铺在纸白背景上。精选区由封面、压暗文字区域的渐变、文字与控件组成。桌面从左侧和底边压暗，手机从底部向上过渡。手机相机主题用深蓝底（`#050717`），其他主题用深绿底（`#071510`）。原生对话框的背景遮罩为 `rgba(15, 20, 15, 0.36)`。

### Shadow Vocabulary

- 图上收藏按钮使用 `0 2px 9px #10140c14`，让白色圆钮在明亮封面上也有边界。
- 底部短消息使用 `0 6px 20px #0d100f1c`，底部距离至少 28px，并避开设备安全区。
- 搜索框获得焦点时使用 `0 0 0 1px var(--ink)` 描边。精选简介使用文字阴影 `0 1px 4px #01120888`。

**The 分隔与浮层 Rule.** 列表用留白和细线分组。只有压在图上的收藏按钮和底部短消息使用投影。

## Shapes

精选区域通栏直角，作品图和辅助说明区共用 `--round`（14px，≤620px 时为 11px）。裁图用 `object-fit: cover`，按作品 ID 调整焦点。普通按钮两端全圆，图标按钮正圆。输入区的圆角随结构变化，助手字段为 9px，讨论单为 10px，搜索输入区为 12px。右侧面板贴边直角，独立搜索框和清除确认框为 18px 圆角。

## Components

### 导航与图标

自绘指南针用黑色圆盘、白色和青柠色指针。站名与图标始终并排。桌面主导航与工作台当前页用 `aria-current`、加粗文字和 3px 下划线标识，手机菜单当前页使用浅青柠底。操作图标来自 Lucide，默认描边宽 1.85，顶部 AI 星形填充青柠黄，描边宽 1.5。只有图标的按钮保留可读的操作名称。

### 精选作品

标题下依次显示作品信息、简介、「查看作品」和收藏。宽屏查看按钮最小高度 48px，左右内边距 24px。底部左侧显示两位页码与可点击的 3px 进度线，右侧放配图说明和翻页按钮。翻页按钮保留半透明深色底和浅色描边，直径依次为 42px、36px（≤700px）和 33px（≤365px）。翻页后用 `aria-live="polite"` 整体读出新内容。

### 按钮与筛选

主操作用墨黑底白字，次操作用纸白底和 1px 灰边。默认最小高度 43px，左右内边距 19px。悬停时主操作底色变浅，次操作改用灰白底并加深边框。次操作选中后使用浅青柠底和橄榄绿文字。清除操作先说明影响范围，再用红底「确认清除」。普通按钮和下拉框禁用时透明度为 0.55。

专业选择直接更新网格。筛选面板按行业、可用资源、作品来源和难度分组，选项最小高度 38px，左右内边距 15px，组内间距 10px。按下的选项以墨黑底、白字、对勾和 `aria-pressed` 表示。底部显示匹配数量，应用后可单独移除条件。无匹配时提供「清空筛选」。筛选按钮的读屏名称包括已启用数量。选择资源条件后，学生可把专业、行业、难度上限和资源带入助手，关键词与作品来源只留在作品展。

### 作品卡与来源

4∶3 封面下方留 15px 再排标题，署名紧随其后。整块图文链接和右上角收藏按钮各自可聚焦。收藏按钮直径 35px，选中后显示青柠底和实心书签。≤590px 时直径改为 30px，伪元素向外延伸 6px 扩大点击区域。

当前 36 件公开作品各配一张独立生成的 AI 主题封面。[封面组件](web/components/common.tsx) 按需选择两种尺寸的 WebP，首幅优先加载。封面作装饰，替代文本留空，作品名称和出处由相邻文字提供。首页精选区、行业页和页脚保留配图说明，详情图注标明「AI 策展配图，仅作主题示意。」并链接原作。

### 从原作到首周小样

[作品详情](web/components/reading.tsx)首屏并列封面与原作概述，紧跟一段策展解读。青柠按钮跳到可用方向，收藏和选题助手放在同一操作区。配图说明旁保留原作链接，论文、仓库可以同时提供已核对的定位入口。原作档案列出证据范围与阅读位置，题名公示明确限制。

[方向选择区](web/components/study-paths.tsx)用浅青柠底、绿色细边、勾选和按下状态共同标记当前路线。较宽且足够高的页面保留左侧选择，右侧先问研究问题，再给改法、最小范围和成果。≤900px 选项回到正文上方，≤620px 纵向排列。正文使用既有阅读字号，首周练习放在浅灰底上，准备、操作、记录对齐。例子注明由编辑拟定。末尾的个人变化输入框按方向保存，允许从文末回到当前选项。

切换不做整段淡入。指针只对按钮给出简短按压反馈，快速切换不阻塞。键盘和减少动态设置下立即显示选中状态。触屏和小屏的原作链接最小高度 44px，复制方向链接不带个人输入。

### 搜索与输入

搜索支持 ⌘K 和 Ctrl+K。弹窗宽度为 `min(605px, 94vw)`，最高 80dvh，打开后聚焦搜索框。空输入显示建议词，有输入时预览至多 5 件，超过 5 件时提供「查看全部」及总数。没有结果时提示换词。搜索和多行输入的占位文字使用 `--muted`，透明度为 1。

讨论单字段采用 16px 文字、1px 灰边和 11px × 13px 内边距。超限字段标记 `aria-invalid`，同时显示计数与红色边线。表单和导出错误使用杏白底、深赭字和 `role="alert"`。保存反馈通过底部短消息和 `role="status"` 提供。

行业探索把同一场景的三个专业方案并列，手机上按阅读顺序纵排。切换查看问题、首周任务和验证指标时保留行业上下文，避免把浏览动作写进个人对比清单。

### 筛选与选题面板

筛选与移动导航从右侧打开，最宽 446px。AI 选题助手最宽 500px。面板宽度受视口限制，高度为 100dvh。标题含关闭按钮，中部独立滚动，底部操作避开安全区。常规内容内边距 28px，助手水平内边距在 ≤600px 时为 20px，在 ≤350px 时为 15px。

助手先显示匹配方式。从作品进入时保留可移除的参考作品。学生可以输入描述或手动选条件，确认后查看至多三个方向。等待时可切回本地匹配。无结果时显示阻碍因素，能单独调整时间或预算才提供试算。进入试算后返回可编辑的确认表，键盘焦点随步骤移动。输入区使用灰白底，聚焦时加深边框。没有输入或正在处理时，发送键改为灰底深灰箭头并禁用。

### 键盘与动效

页面提供跳至正文的链接。焦点默认用 3px 深绿色轮廓（`#506f03`），外移 4px。普通表单字段使用 2px 轮廓（`#516c0c`），外移 2px。搜索和助手输入区由容器显示焦点。对话框使用原生 `showModal()`，支持 Esc、关闭按钮和点击遮罩，关闭后将焦点还给仍在页面上的原入口。

[动效样式](web/app/motion.css) 区分指针和键盘。指针按下控件时缩至 0.97 倍（140ms），精选封面淡入淡出（260ms），精细指针悬停时只放大卡片内的图片（1.032 倍，255ms）。侧栏从右侧偏移 13% 进入（255ms），离场时右移 9%（145ms）。键盘操作直接响应。系统开启减少动态效果时关闭过渡和动画，并使用即时滚动。

## Do's and Don'ts

### Do:

- **Do** 新封面同时检查通栏、窄屏和 4∶3 缩略图，保证主体可辨，题名和配图说明清楚。
- **Do** 更换精选作品后，在 320px 和 600px 宽度逐件翻页，检查标题、两行简介和底部按钮是否相互遮挡。
- **Do** 用键盘从「跳至主要内容」进入正文，打开面板后按 Esc，检查焦点是否回到原入口。
- **Do** 保留作者自述或高校来源的区分，允许从配图说明旁直接核对原文。

### Don't:

- **Don't** 不要把 AI 配图当成原作截图，也不要把书法字体扩展到正文和表单。
- **Don't** 不要让精选作品自动播放，也不要让助手遮住初次打开的作品展。
- **Don't** 不要只靠悬停显示收藏和翻页操作，也不要只用颜色传达已选、超限或出错。
- **Don't** 不要给整张作品卡加投影，或把白底上的说明文字改成青柠黄。
