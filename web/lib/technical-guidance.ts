import type { Track } from "./blueprint"

// Short, independent prompts for students bringing their own title.
// Choosing a track changes the hints, never the student's answers.
type Playbook = {
  question: string
  options: [string, string][]
  example: [string, string, string]
  record: [string, string, string]
  call: string
  failure: string
  tests: [string, string][]
  first: string
}
export const guidance: Record<Track, Playbook> = {
  web: {
    question: "用户在哪一步容易做错？从点击前到返回页面，哪个状态绝不能丢？",
    options: [
      ["原生 JavaScript + 本地 JSON", "适合单页操作，用少量假数据核对每次点击后的界面。"],
      ["Vue + Pinia + 组件测试", "适合多个页面共享状态，先统一数据来源，再测试切换和刷新。"],
    ],
    example: ["保留筛选", "列表状态", "按分类过滤列表，退出详情后恢复之前的选择。"],
    record: ["筛选条件", "categoryId, page", "切换分类时页码重置为 1。"],
    call: "filter(items, categoryId) → 匹配条目与数量",
    failure: "分类已删除时提示重新选择，保留其他输入。",
    tests: [
      ["筛选图书，打开详情再返回", "仍在图书分类"],
      ["该分类恰好没有条目", "显示空结果和清除入口"],
    ],
    first: "选取一条操作路径，画出点击前后两张界面，标出必须保留的字段。",
  },
  backend: {
    question: "哪条业务规则在重复提交、回滚或两人同时操作时也必须成立？",
    options: [
      ["Python + SQLite + pytest", "先在单机串行重放固定请求，核对记录和余额。"],
      ["Java + PostgreSQL + 集成测试", "适合多连接并发，需准备独立会话、回滚和重复请求样例。"],
    ],
    example: ["确认借用", "借用事务", "检查余量并登记借用单，失败时撤销扣减。"],
    record: ["借用单", "requestId, itemId, state", "请求号唯一，归还时只恢复一次余量。"],
    call: "borrow(itemId, requestId) → 借用单号或库存不足",
    failure: "设备不存在时返回原因，不写借用单。",
    tests: [
      ["库存 2，借 1 件", "生成 1 笔借用，余量 1"],
      ["同一请求号再次提交", "返回原单号，余量不变"],
    ],
    first: "画出一张状态表，手动重放一次正常请求和一次重复请求。",
  },
  algorithm: {
    question: "什么情况算可行？先用能穷举的小样例写出正确答案，再比较两种做法。",
    options: [
      ["Python + pytest", "适合列举小规模解，拿手算结果检验边界。"],
      ["TypeScript + Vitest + 可视化页面", "适合把每次判定画出来，先测纯函数，再接界面。"],
    ],
    example: ["筛选可行分组", "约束检查器", "逐组核对上限，超出时返回原因。"],
    record: ["分组", "groupId, capacity, memberIds", "成员不重复，人数不超过上限。"],
    call: "fits(group, newMembers) → 是否能接收与剩余容量",
    failure: "人数为负数时拒绝计算，不改动原分组。",
    tests: [
      ["上限 4，已有 1 人，加入 2 人", "允许，还余 1 位"],
      ["上限 4，已有 3 人，加入 1 人", "恰好满员，允许加入"],
    ],
    first: "画出最小可行解，再改动一个数字，造出恰好不满足约束的例子。",
  },
  search: {
    question: "谁来判断返回的条目是否相关？固定同一批查询，把改动前后的排序并排看。",
    options: [
      ["JavaScript + 本地 JSON", "适合小目录，直接展示命中字段和排序理由。"],
      ["Python + SQLite + 离线评测脚本", "适合批量比较多组查询，需要先标注哪些结果相关。"],
    ],
    example: ["检索讲座", "关键词索引", "先匹配标题，再匹配摘要，按编号去重。"],
    record: ["讲座", "id, title, summary", "标题不能为空，同一讲座只返回一次。"],
    call: "search(query, entries) → 有序编号列表和命中字段",
    failure: "空查询时提示填写关键词，不展示默认推荐。",
    tests: [
      ["A 的标题和 B 的摘要含“机器人”", "A 排在 B 前面"],
      ["同一条的标题和摘要都命中", "只返回一次"],
    ],
    first: "列出五条查询和每条应出现的编号，单独保留一个应无结果的查询。",
  },
  data: {
    question: "数据从哪里来？先定一个简单的对照方法，再说明哪些样本不能用于拟合或补值。",
    options: [
      ["Python + CSV + 单元测试", "适合小样本和逐行核对，原始列与处理列分开保留。"],
      ["pandas + Jupyter + 可复现实验脚本", "适合按组对照，需固化清洗步骤、样本划分和误差计算。"],
    ],
    example: ["核对预测误差", "误差计算器", "对齐日期后逐日取绝对误差，再对有效天求平均。"],
    record: ["日记录", "date, observed, predicted", "一天一条，真实的零值与缺报分开。"],
    call: "evaluate(truth, prediction) → 平均绝对误差与有效天数",
    failure: "没有可对齐的日期时标出缺数据，不输出误差为零。",
    tests: [
      ["实测 12、16，预测 10、20", "平均绝对误差为 3"],
      ["实测为 0，预测为 2", "保留该样本，绝对误差为 2"],
    ],
    first: "自编一小段能手算的数据，分出对照列和结果列，先算一遍目标指标。",
  },
  graphics: {
    question: "画面里哪个对象随位置或时间改变？设备不在手边时，哪些计算能先在平面画布验证？",
    options: [
      ["Canvas + TypeScript", "可在浏览器重放固定坐标和事件，不能代替真机跟踪测试。"],
      ["Unity + C# + 测试设备", "适合验证真实跟踪事件，先确认设备兼容、素材许可和复现条件。"],
    ],
    example: ["选中热点", "命中检测器", "将点击坐标换到画布坐标系，判断是否落在矩形内。"],
    record: ["热点", "id, x, y, width, height", "宽高为正，左上边计入，右下边不计入。"],
    call: "hitTest(x, y, marks) → 标记编号或空",
    failure: "坐标超出画布时清除上次选择。",
    tests: [
      ["热点从 (0,0) 到 (20,20)，点击 (5,5)", "高亮该热点"],
      ["点击右侧边缘 (20,5)", "不命中"],
    ],
    first: "固定一张自绘底图和一组坐标，记录三次输入应出现的画面。",
  },
  ai: {
    question: "怎样让别人判断回答是否有依据？把规则方法当作基线，保留应该答不出来的问题。",
    options: [
      ["Python + 本地样例 + 关键词检索", "先建立无需模型的对照，逐题记录能否找到依据。"],
      [
        "Python + 向量检索 + 人工评分表",
        "适合对比召回方法，需明确语料使用许可、评测集与计算成本。",
      ],
    ],
    example: [
      "返回可核对的段落",
      "证据检索器",
      "用已授权文本作检索库，按得分排序，低于门槛时返回未找到。",
    ],
    record: [
      "文段",
      "documentId, paragraphId, text, source",
      "每段可回到来源，测试答案不写进检索库。",
    ],
    call: "retrieve(question, corpus) → 段落编号与来源",
    failure: "没有支持材料时明确提示缺少依据。",
    tests: [
      ["样例库只有第 3 段说明闭馆日，询问闭馆日", "引用第 3 段"],
      ["询问样例库未收录的开放时间", "提示未找到，不能猜测"],
    ],
    first: "先写五个带依据的问题和两个无依据问题，给每题标出期望段落或拒答条件。",
  },
  device: {
    question: "哪些读数必须来自实机？先用模拟序列定义异常、掉线和恢复时的状态。",
    options: [
      ["Python + 模拟传感器 + CSV", "可先重放时间序列与丢包，结论限于逻辑验证。"],
      [
        "微控制器 + 串口日志 + 本地可视化",
        "需要可用硬件，先核对采样周期、单位与可重复的实验条件。",
      ],
    ],
    example: ["识别读数超限", "采样状态机", "连续两次超过阈值才显示提醒，缺失值不参与计算。"],
    record: ["读数", "deviceId, timeMs, value, unit", "同一设备的时间递增，缺失不能写成零。"],
    call: "update(samples, threshold) → 当前状态和触发时间",
    failure: "设备离线时标记数据不可用，不沿用旧状态。",
    tests: [
      ["阈值 10，连续读到 11、12", "第二次后显示超限"],
      ["阈值 10，读到 10、11", "不触发连续超限"],
    ],
    first: "列出一组常规、一组缺报和一组恰好等于阈值的虚构读数。",
  },
  other: {
    question: "先确定一个用户的一次操作。别人给你什么输入，你准备交还什么可核对的结果？",
    options: [
      ["本地脚本 + 固定样例", "先验证一条规则，保存输入输出，方便重复运行。"],
      ["浏览器原型 + 模拟数据", "适合让人走完一条流程，先明确不验证真实服务。"],
    ],
    example: ["检查申请", "规则检查器", "按编号核对申请是否满足要求，返回未满足的项。"],
    record: ["申请", "id, status, createdAt", "编号唯一，状态只按允许的顺序变化。"],
    call: "check(request) → 是否通过与原因",
    failure: "缺失必填项时指出位置，不创建记录。",
    tests: [
      ["输入一条字段齐全的申请", "返回通过和申请编号"],
      ["恰好缺少一个必填项", "指出该字段并保留原输入"],
    ],
    first: "把一条真实需求改写为虚构输入、处理规则与期望输出，先在纸上走一遍。",
  },
}
