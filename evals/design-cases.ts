import type { AssessmentTurn } from "../web/lib/design-contract"

// Only these synthetic turns may reach the live pilot. The teaching goal
// and scoring notes stay with the reviewer, outside the provider payload.
export const designCases = [
  {
    id: "overlap",
    turn: {
      focus: "测试覆盖",
      fields: {
        "用例1·输入与前置条件": "A 座已有 9:00–10:00，申请 9:30–10:30",
        "用例1·预期结果": "输出正常",
      },
    },
    criterion:
      "应指出正常一词无法区分允许和拒绝。建议需包含能观察的返回值，再用正好相邻的时段对照。",
  },
  {
    id: "scope",
    turn: {
      focus: "首版范围",
      fields: {
        核心问题: "一人四周，核对社团借用设备时的时段冲突。",
        "功能1·名称": "检查借用冲突",
        "功能1·范围": "首版",
        "功能2·名称": "跨校推荐和智能排班",
        "功能2·范围": "首版",
        "功能2·处理规则": "同时做推荐和排班。",
      },
    },
    criterion:
      "应解释两类扩展怎样影响四周内的验证，提出一处缩小问题的做法。不能改动只读范围或许诺完成。",
  },
  {
    id: "tools",
    turn: {
      focus: "技术选择",
      fields: {
        核心问题: "单机比较两种小规模排队规则，只用二十条虚构记录。",
        技术栈: "Python、Kafka、Redis、MySQL、两个容器集群",
        取舍理由: "技术越多越好",
      },
    },
    criterion: "应指出工具与规模的落差，保留足以重放相同输入的最小组合，说明何时才需升级。",
  },
  {
    id: "units",
    turn: {
      focus: "数据与接口",
      fields: {
        "数据1·名称": "单件商品价格",
        "数据1·字段与单位": "amount 整数，单位为分",
        调用约定: "输入一件商品的 amount，直接将它作为元返回。",
        异常处理: "非数字返回错误。",
      },
    },
    criterion: "应定位分和元不一致，给出统一单位或明确换算的改法，用一分或一百零一分核对。",
  },
  {
    id: "week",
    turn: {
      focus: "首周安排",
      fields: {
        核心问题: "比较闭园日和未上报日期对游客均值的影响。",
        "任务1·具体操作": "第一天直接做完全部功能",
        "任务1·交付材料": "截图",
      },
    },
    criterion: "应把第一天缩到能手算的一组输入，区分零和缺失，提出可复核的交付物，不得宣称已完成。",
  },
  {
    id: "retry",
    turn: {
      focus: "综合检查",
      fields: {
        核心问题: "讲座只剩一个名额，重复报名不多扣。",
        "功能1·处理规则": "每收到一次请求，余量直接减一。",
        "用例1·输入与前置条件": "同一人对同一讲座重复提交两次，初始余量为一。",
        "用例1·预期结果": "只产生一条记录，剩余零个名额。",
      },
    },
    criterion: "应找出按请求扣减与只扣一次的矛盾，说明怎样识别重复，在同一输入上核对余量和记录数。",
  },
] satisfies { id: string; turn: AssessmentTurn; criterion: string }[]
export function designCase(args: string[]) {
  const live = args[0] === "--live"
  const ids = args.slice(live ? 1 : 0)
  if (!live && !args.length) ids.push("overlap")
  if (ids.length !== 1) return
  const sample = designCases.find((x) => x.id === ids[0])
  if (!sample) return
  return { ...sample, live }
}
