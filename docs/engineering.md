# 工程与运行手册

运行目标是单机演示，以及条件具备后由负责人管理的受控测试。建议 Node.js 24 LTS，项目约束至少 22.14。先在根目录运行 `npm ci`。演示不需要数据库、模型账号、Docker 或外部图片服务。

## 本机入口

| 用途 | 命令与默认端口 |
| --- | --- |
| 开发 | `npm run dev -- -p 3338`，打开 [本机首页](http://127.0.0.1:3338) |
| 生产预览 | `npm run build` 后运行 `npm start -- -p 3338`。同一端口只运行一个进程 |
| 自定义端口 | 替换 `-p` 后的数字。主机、协议或端口变化会进入不同的浏览器存储空间 |
| 可选隔离部署 | 根目录的 [Compose](../compose.yaml) 只将应用端口绑定至 127.0.0.1，默认 3339。数据库不直接映射至主机 |

本机端口仅供本机浏览器打开。手机界面可以用浏览器设备模拟检查。外部学生手机不能直接访问另一台电脑的 127.0.0.1。受控网络试用须单独配置访问控制和主体条件，详见[上线核对清单](readiness.md)。

## 代码入口与数据流

- [web/app](../web/app) 使用 Next.js App Router。根布局在服务器读取一次当前目录，页面通过 React 上下文共享。主页、作品详情、行业探索、指南、工作台复用站点导航与助手。展览元数据与选题建议随页面交给浏览器，试点只放可公开展示的条目。
- [model.ts](../web/lib/model.ts) 和 [match.ts](../web/lib/match.ts) 校验目录并筛选。任何必需来源暂停就剔除方向。专业、行业、所需人数、时间、预算、最高难度和缺失资源是硬条件。[对话提取](../web/lib/coach.ts)要求有明确的工期和预算才能自动填写这两项，不能仅依赖模型推断。日历月份不折算成周数，按每月四周估算，余量不足整周时向下取整，最低一周。相互矛盾时按较小值建议，由学生复核。满足最低周数但低于最高周数时显示最小范围提示。当前作品在满足条件时优先，其次按关键词与时间余量排序。没有候选时不给凑数推荐。
- [coach-panel.tsx](../web/components/coach-panel.tsx) 区分已确认条件和本轮草稿。用户可以手动修改每个条件、取消追问、移除参考作品或重新开始。本地中文规则只能处理常见表达，例如一个月按四周估算。复杂句、双重否定、范围或特殊术语要在确认表中复核。
- [工作台状态](../web/lib/shelf.ts) 仅在当前浏览器保存。IndexedDB 使用 grad-compass / student / workbench-v1。事务完成前，本标签页在 sessionStorage 临时记下待写操作，提交后移除。快速刷新会先回放，通过 BroadcastChannel 同步其他同源标签页。不同字段分别更新，同一字段并发编辑以后写入为准。IndexedDB 不可用或写入失败时，改为本标签页会话暂存。刷新可恢复，其他标签页的普通更新不会覆盖这份暂存，也不会将整份暂存写回其他人的记录。两类存储均不可用时只能在当前页面编辑。单独禁用会话存储时无法保障立刻刷新前的最后一次修改。清空操作独立删除持久记录，等待事务完成再提示成功，并通知可达的其他同源标签页清空。无法确认删除时提示手动清理本站数据。共用设备使用独立的临时浏览器配置，结束时关闭全部相关标签页。没有跨设备恢复、账号或云备份。
- [版本检查](../web/app/api/catalog/route.ts) 只返回当前公开目录的 SHA-256 摘要，响应禁止缓存。推荐和导出前发起同源 GET，不带草稿、条件或来源页地址。模型排序结束、异常降级、中途改用本地匹配或生成 PDF 后，在展示或下载前再次核对版本。数据库模式回到标签页时也复查。发现换版提示刷新。内置演示目录允许断网后继续使用已加载记录。数据库模式无法核对时暂停新推荐和导出，避免用旧目录顶替。已展示的旧画面和已下载文件无法远程抹除。
- [导出组件](../web/components/export.tsx) 动态加载 pdf-lib、fontkit 和本站中文字体，PDF 在浏览器内生成，不传笔记。清单按需分页，讨论单固定一页 A4，超长、过多换行、不支持的字符或不可排入一页时提示修改。可编辑内容保存在工作台，PDF 为导出时的定稿快照。首次导出需要加载约 7.4 MiB 的字体。更换中华字形后重新做渲染验证。

## 千问接入与停用

1. 本机离线匹配直接运行。需要在已批准的环境进行真实验证时，先核对地区、模型、日志、校规、费用和使用告知。将 [配置模板](../web/.env.example) 复制为 `web/.env.local`，不要覆盖已有文件。不要将密钥发到聊天、浏览器配置或版本库。
2. 在该文件中填写北京区服务端 `DASHSCOPE_API_KEY`、适用的 `DASHSCOPE_WORKSPACE_ID` 及 `ENABLE_AI=true`。业务空间只接受单个合法子域名标识，空值只适用于支持传统公共入口的账号。按[官方地域及接口说明](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope)确认控制台配置。检查 [provider.ts](../web/lib/provider.ts) 中锁定的 qwen3.7-plus-2026-05-26 是否仍可用、是否支持[结构化输出](https://help.aliyun.com/zh/model-studio/qwen-structured-output)。重启进程。
3. 助手仍默认使用本地路径。使用者须自行确认学校和导师允许，并选择同意本次发送。只有两项齐全才请求模型。取消勾选或关闭面板阻止后续发送。选择手动填写会清除两项确认。浏览器关闭请求无法保证供应商停止已经开始的处理或计费。
4. `POST /api/coach` 只收同源 JSON，正文上限 4096 字节。请求分为 parse 和 rank 两种。前者解析当轮描述，后者接收已确认的结构化条件和兴趣文字。模型只见服务器筛出的最多 12 个候选的必要字段。外部请求上限 16,000 字节、输出上限 600 tokens、超时 11 秒。服务端校验数量、编号、去重、锚点、依据类别。无候选跳过排序。
5. [selection.ts](../web/lib/selection.ts) 定义的 NDJSON 按 meta、item、end 发送已验证的结果。模型端一次返回 JSON，网页端逐项解析但不会提前开放条目操作。客户端检查完整候选列表及版本后，再由 [json-render 注册表](../web/components/recommendations.tsx) 的 Results、Direction 插入本地组件。链接、原作信息、验证方法、按钮行为均由程序提供。无自由 HTML、动态脚本或模型自选外链。
6. 额度不足、服务不可用、超时、结构错误或伪造编号均有本地路径。`AI_CALLS_PER_DAY` 默认 60，`AI_CALLS_PER_MONTH` 默认 480。可选 `AI_USAGE_METRICS=true` 仅记录用量、模型、操作与时延。单进程计数重启会重置。多实例需要服务端共享配额、真实身份、反滥用与账单告警。停用时改为 `ENABLE_AI=false`，移除密钥后重启。如有泄漏风险，在供应商端撤销密钥。

隐私过滤依靠输入提醒、常见模式匹配和两步同意。无法识别所有个人资料，也不能证明真实校方许可。正式邀请前需补足组织审核、账户权限、留存和事件响应。详见[试点手册](pilot.md)。

## 可选 PostgreSQL

`DATABASE_URL` 留空时使用编译进应用的 [content](../content) 目录。修改本地内容需要重建生产版。填写数据库连接后，不再自动切回本地目录。使用专用测试库，先由能建表的发布角色执行首次导入，应用读取角色只需读取已发布数据。演示 Compose 为便于本机使用，两个进程共享同一实验库身份，正式服务应分开。

```sh
npm run db:import -- --if-empty
npm run db:import -- --history
npm run db:import
```

首行只在空库初始化。第二行查看历史，第三行明确发布当前文件。导入时按 schema 校验、计算完整版本摘要，在一个事务内写入历史并切换当前项。重复导入同一内容不会新建历史版本。无效、空白或写入失败时回滚。数据库完整版本包含暂停记录，网页版本号只包含可展示记录，两者用途不同。

完成撤回清单比对后，使用 `npm run db:import -- --restore <历史中的64位摘要>` 切回已知安全版本。不要恢复已撤回作品。若历史快照含撤回项，先在本地目录中标记其暂停状态，复核后作为新版本导入。应用代码、展示文件、数据库备份分别管理，目录历史不能替代异机备份。

本机 Docker 使用方法如下。需要已启动的 Docker 引擎和 Compose 插件，首次构建会下载镜像和 npm 依赖。

```sh
export GRAD_DB_PASSWORD="$(openssl rand -hex 24)"
docker compose config --quiet
docker compose up --build -d
docker compose ps
docker compose run --rm seed npm run db:import -- --history
```

只在首次创建实验库时生成口令，并安全保管以便再次启动。使用现有数据卷时沿用对应口令。打开 [Docker 预览](http://127.0.0.1:3339)。本机容器不读取 `web/.env.local`，需要的变量从调用 Compose 的环境传入。更新目录需要先构建新镜像，再明确执行 `docker compose run --rm seed npm run db:import`。结束演示可执行 `docker compose stop`，保留数据卷。

## 资产更新与验证

封面为 ImageGen 生成的主题画。上线 WebP 和[提示词记录](image-prompts.json)已随项目交付。重建封面时将受控原始图路径按作品 ID 写入本机 `.local/inputs.json`，使用 `node scripts/prepare-art.mjs` 编码，不依赖第三方图床。原始生成文件未放入版本库。替换图像时按[内容手册](content-ops.md)登记实际来源，没有对应授权前不要混用原作与主题画标识。

字体源为 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) 与 [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc)。派生字体附有 [OFL 文件](../web/public/fonts)。如需更新，在独立 Python 环境安装 fonttools 与 brotli，将上游字体存为 `.local/fonts/MaShanZheng.ttf`、`.local/fonts/NotoSansSC.ttf`，运行 `python3 scripts/prepare-fonts.py`。标题字要覆盖所用汉字，PDF 子集要检查缺字、笔画和行距。运行 `npm run samples` 后用独立阅读器逐页检查两个输出及链接。

完整验收见[验证记录](verification.md)。临时 PostgreSQL 17.12 已完成本机撤回、版本恢复和重启验证。仍需在目标系统实测 Docker、数据库分权及备份、真实千问、校内访问和手机真机。不要将本机验证记录当作对外发布凭证。
