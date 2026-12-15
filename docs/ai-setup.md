# 给毕设指南针接入自己的 API Key

v0.4.0 默认在浏览器里匹配作品。选题者可以不注册、不交出自己的密钥，也可以在服务端准备好模型后，自愿开启两次有明确目的的追问。当前没有安装、下载或运行本地大模型。

## 先选运行环境

- **中国内地本科试点**先用本地规则。若校方、参与者、服务条款和数据处理安排均允许，可独立选用百炼北京区的千问。请先读[试用边界](readiness.md)，不要将演示端口向公网转发。
- **OpenAI API** 只在官方支持的服务地区和符合组织要求的环境中启用。中国内地目前未列入[支持清单](https://developers.openai.com/api/docs/supported-countries)。服务覆盖范围可能变化，启动前重查。
- 只配一个提供方，不会把失败的请求改发另一家。服务不可用时，学生仍可在本机选题。所有试用都应允许学生退出模型处理。

## 在支持的环境中启用 OpenAI

1. 项目负责人按[官方开发指南](https://developers.openai.com/api/docs/quickstart)创建独立项目的 API Key。先在供应商端核对权限、可用额度、预算和告警。不要把密钥发给学生、写进对话、放进浏览器或截图。
2. 在仓库根目录运行以下命令，已有配置会保留。在自己的编辑器里打开 `web/.env.local`。示例文件继续留空。

```sh
test -f web/.env.local || cp web/.env.example web/.env.local
chmod 600 web/.env.local
git check-ignore web/.env.local
```

3. 对照下列几行编辑私有文件。在 `OPENAI_API_KEY=` 的等号后粘贴你自己的值。不要加 `NEXT_PUBLIC_` 前缀。保留原有数据库设置。首次验证可先调低单进程调用次数。

```dotenv
ENABLE_AI=true
AI_PROVIDER=openai
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5-mini
AI_CALLS_PER_DAY=6
AI_CALLS_PER_MONTH=30
```

4. 保存后，从同一终端在仓库根目录执行 `npm run ai:check`。此命令只看开关、密钥是否存在、模型名等本机配置，**不会验证真实密钥，也不会发送请求**。已有环境变量优先，若结果和文件不同，请核对启动进程使用的变量名，不要输出密钥值。
5. 重新启动网站进程。第一次启动可用 `npm ci` 后运行 `npm run dev -- -p 3338`。若运行生产预览，先 `npm run build`，再 `npm start -- -p 3338`。同一端口只开一个进程。容器需通过部署环境单独注入密钥，详见[工程手册](engineering.md)。

默认模型见[官方模型页](https://developers.openai.com/api/docs/models/gpt-5-mini)。替换模型前核对 Responses API、严格 JSON Schema 和模型参数兼容性。代码用官方 TypeScript 客户端以及 [Agents SDK](https://openai.github.io/openai-agents-js/guides/agents/) 的两个模块。没有配置自定义代理地址或任意模型端点的前端输入框。

## 想用千问时

保留上面的私有文件，改用 `AI_PROVIDER=qwen`、`ENABLE_AI=true` 和北京区 `DASHSCOPE_API_KEY`，清空 `OPENAI_API_KEY`。按账号需要填写 `DASHSCOPE_WORKSPACE_ID`，仅填写业务空间标识。留空只适用于支持原公共入口的账号。按[百炼地域与接口说明](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope)核对北京区入口和 [JSON 输出支持](https://help.aliyun.com/zh/model-studio/qwen-structured-output)，模型标识见 [provider.ts](../web/lib/provider.ts)。重启应用，重新确认所显示的服务名称。

旧版若只配置了千问且未设置 `AI_PROVIDER`，继续沿用千问配置。只填 OpenAI 密钥时应显式设置提供方。切换服务后，已打开的旧页面要刷新并重新选择授权。没有匹配授权的请求会被拒绝。

## 确认是否真的接通

| 运行方式 | 会做什么 | 可能调用模型的次数 |
| --- | --- | --- |
| `npm run ai:check` | 看服务是否配置，绝不打印密钥 | 0 |
| `npm run eval:mentor` | 预演自习室案例。可在 `--` 后加 `returns-01` 或 `xiangbo-02` | 0 |
| `npm run test:openai` | 生产构建后在本机 3341 启动独立测试服务，官方 SDK 收到预置的模拟响应 | 0 次外部调用 |
| `npm run ai:check -- --live` | 用一条虚构描述验证条件提取，输出耗时和可得用量 | 最多 1 次，可能计费 |
| `npm run eval:mentor -- --live study-room-01` | 用指定的[虚构案例](../evals/mentor-cases.ts)试选题和进一步追问。首选不同或首轮失败就停。只允许预设编号 | 最多 2 次，可能计费 |

浏览器里打开[定制方案](http://127.0.0.1:3338/desk?tab=plan)，试第一条示例。选择“梳理我的条件”。已经配置时，“确认条件”末尾会出现提供方名称。核对本次拟发送的文字，符合要求再勾选两项。

- **第一次**点击“找适合我的方向”。服务器先用已发布的作品、周数、预算、专业、资源和偏好筛出至多六个候选。模型提出一个切口和一个追问，页面显示接收方。没有满足条件的候选时不会请求模型。
- **第二次**选定一个方向，填入对象和回答，再点击“请 AI 帮我缩小范围”。只在这一方向的两种问题内建议调整。是否采纳由本人决定。再次点击会产生新请求。
- **确认结果**时，先看“完成标志”，再做虚构练习，最后换成自己的材料。验证依据、练习答案、个人试做记录和讨论单不随这两次请求发送。学生主动写入兴趣、对象及回答栏的内容会随对应请求发送。保存和导出不调用模型。

旧助手另有条件提取和排序两种操作，需在该面板另行确认。取消可以阻止继续处理和展示过期回答，已经送出的请求可能仍由提供方处理或计费。

## 发现问题怎么办

| 现象 | 先检查什么 |
| --- | --- |
| 只出现本地匹配 | 确认编辑的是 `web/.env.local`。检查开关、提供方拼写、对应的密钥和进程是否重启。网页不接收密钥 |
| 配置显示就绪但联网检查失败 | 核对服务地区、项目权限、模型可用性和网络。检查账单与限制。不要为排查问题公开环境文件 |
| 收到限流或超时 | 暂时使用本地步骤，核对每分钟和账期限制。没有静默重试。应用额度是进程级计数，服务重启会重置，命令行检查另开进程 |
| 编号或建议被拒绝 | 先查当前候选、资源限制、JSON 格式和来源版本。无效结果不会变成自己的记录。可用 `npm run eval:mentor` 与本地结果对照 |
| 想完全停用 | 设置 `ENABLE_AI=false`，移除该进程的密钥并重启。若有泄漏风险，应立即在提供方撤销并替换密钥。本机清空无法撤回已经发送的数据 |

[OpenAI 适配器](../web/lib/openai-agent.ts)每次只运行一个受约束的 Agent 回合，禁用重试、工具、[Agent 追踪](https://openai.github.io/openai-agents-js/guides/tracing/)和响应持久化。`store: false` 不等于供应商零留存。试用前核对[官方数据使用与日志说明](https://developers.openai.com/api/docs/guides/your-data)。本机规则也依赖运行中的网站核对作品状态。离线大模型适配和完全断网试用尚属后续规划。
