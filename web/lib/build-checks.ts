import type { Blueprint, TestExample } from "./blueprint"
import {
  activeBook,
  buildBasis,
  type Book,
  type Column,
  type Endpoint,
  type Run,
  type Table,
  type Unit,
} from "./build-book"

export type Problem = { target: string; message: string }
const normalized = (s: string) => s.trim().normalize("NFKC").toLowerCase()
const identifier = /^[\p{L}_][\p{L}\p{M}\p{N}_]*$/u
const filled = (...args: string[]) => args.every((s) => s.trim())
const same = (a: string, b: string) => normalized(a) === normalized(b)
export const isKey = (t: Table, c: Column) =>
  c.role === "unique" ||
  (c.role === "primary" && t.columns.filter((k) => k.role === "primary").length === 1)
export function findColumn(tables: Table[], id: string) {
  for (const table of tables) {
    const column = table.columns.find((c) => c.id === id)
    if (column) return { table, column }
  }
}

// These checks establish a usable dictionary, not the truth of the student's
// business rules. The same checks guard the editor, SQL preview and reducer.
export function tableProblems(tables: Table[]): Problem[] {
  const issues: Problem[] = []
  if (!tables.length) return [{ target: "", message: "先在数据与接口中加入一条记录结构。" }]
  for (const table of tables) {
    const add = (message: string) => issues.push({ target: table.entity, message })
    const name = table.name.trim()
    if (!identifier.test(name) || /^sqlite_/i.test(name))
      add("表名用中英文、数字或下划线，以文字或下划线开头，避开 sqlite_ 前缀。")
    else if (tables.some((t) => t !== table && same(t.name, name)))
      add("全案有同名表。给不同记录起不同的名字。")
    if (!table.rule.trim()) add("写一条约束，例如结束时刻必须晚于开始时刻。")
    if (!table.columns.some((c) => c.role === "primary"))
      add("选择能唯一定位一行的主键。多个主键字段一起构成联合主键。")
    for (const [i, c] of table.columns.entries()) {
      const label = "字段 " + (i + 1) + " · "
      if (!identifier.test(c.name.trim()))
        add(label + "用中英文或下划线开头，名称内可加数字。把单位说明写在表约束里。")
      else if (table.columns.some((other) => c !== other && same(other.name, c.name)))
        add(label + "同表中名称重复，请改名。")
      if (c.target) {
        const link = findColumn(tables, c.target)
        if (!link || !isKey(link.table, link.column) || link.column.id === c.id)
          add(label + "请重新选择外键指向的单列主键或唯一字段。")
        else if (link.column.type !== c.type)
          add(label + "外键应与 " + link.table.name + "." + link.column.name + " 类型一致。")
      }
    }
  }
  return issues
}

// Only validated identifiers and closed type choices enter executable SQL.
// Rules, examples, observations, filenames and student prose never do.
const quote = (s: string) => '"' + s.trim().replaceAll('"', '""') + '"'
export function sqliteSchema(tables: Table[]) {
  if (tableProblems(tables).length) return
  const statements = tables.map((t) => {
    const lines = t.columns.map((c) => {
      const type =
        c.type === "BOOLEAN"
          ? "INTEGER"
          : ["DATE", "DATETIME", "JSON"].includes(c.type)
            ? "TEXT"
            : c.type
      const ref = findColumn(tables, c.target)
      return (
        quote(c.name) +
        " " +
        type +
        (c.role === "optional" ? "" : " NOT NULL") +
        (c.role === "unique" ? " UNIQUE" : "") +
        (c.type === "BOOLEAN" ? " CHECK (" + quote(c.name) + " IN (0, 1))" : "") +
        (ref ? " REFERENCES " + quote(ref.table.name) + " (" + quote(ref.column.name) + ")" : "")
      )
    })
    lines.push(
      "PRIMARY KEY (" +
        t.columns
          .filter((c) => c.role === "primary")
          .map((c) => quote(c.name))
          .join(", ") +
        ")",
    )
    return "CREATE TABLE " + quote(t.name) + " (\n  " + lines.join(",\n  ") + "\n);"
  })
  return ["PRAGMA foreign_keys = ON;", ...statements].join("\n\n")
}
export function callLabel(e: Endpoint) {
  return (e.method === "CALL" ? "" : e.method + " ") + (e.path.trim() || "未命名接口")
}
function routeKey(a: Endpoint) {
  const path = a.path.trim()
  return a.method + " " + (a.method === "CALL" ? path : path.replace(/\{[^/{}]+\}/g, "{}"))
}
export function endpointProblems(b: Blueprint, p: Book): Problem[] {
  const { units, endpoints, tables } = activeBook(b, p)
  const issues: Problem[] = []
  for (const u of units) {
    const calls = endpoints.filter((a) => a.feature === u.feature)
    const target = calls[0]?.id || ""
    const feature = b.features.find((f) => f.id === u.feature)
    if (!feature || !filled(feature.name, feature.module, feature.logic))
      issues.push({ target, message: "在功能与模块中补齐功能名、模块和处理规则。" })
    if (!b.access.some((a) => a.feature === u.feature && tables.some((t) => t.entity === a.entity)))
      issues.push({ target, message: "在数据与接口中标出该功能读取或写入哪一项数据。" })
    if (!calls.length) issues.push({ target, message: "每个首版功能至少保留一个接口。" })
  }
  if (!units.length) issues.push({ target: "", message: "至少需要一项首版功能。" })
  for (const a of endpoints) {
    const add = (message: string) => issues.push({ target: a.id, message })
    if (a.method === "CALL") {
      if (!identifier.test(a.path.trim())) add("填函数名，例如 canBook。参数单独写在输入栏。")
    } else if (
      !/^\/(?:[\p{L}\p{N}._~-]+|\{[\p{L}_][\p{L}\p{N}_]*\})(?:\/(?:[\p{L}\p{N}._~-]+|\{[\p{L}_][\p{L}\p{N}_]*\}))*$/u.test(
        a.path.trim(),
      ) ||
      a.path
        .trim()
        .split("/")
        .some((seg) => seg === ".." || seg === ".")
    )
      add("路径以 / 开头，例如 /bookings/{id}。查询参数写在输入栏。")
    if (endpoints.some((x) => x !== a && routeKey(x) === routeKey(a)))
      add("相同的函数名或请求方式和路径只能定义一次。")
    if (!filled(a.request, a.response, a.error)) add("写明输入、正常返回和失败时怎么处理。")
  }
  return issues
}
export function sameTest(a: TestExample, b: TestExample) {
  return (
    a.id === b.id &&
    a.feature === b.feature &&
    a.kind === b.kind &&
    a.input === b.input &&
    a.expected === b.expected
  )
}
export function testRuns(p: Book, t: TestExample) {
  return p.runs.filter((r) => r.test.id === t.id)
}
export function validRun(p: Book, u: Unit, t: TestExample, r?: Run) {
  return !!r && sameTest(r.test, t) && r.edition === p.edition && r.epoch === u.epoch
}
export function currentRun(p: Book, u: Unit, t: TestExample) {
  const r = p.runs.find((s) => s.test.id === t.id)
  return validRun(p, u, t, r) ? r : undefined
}
export function testsFor(b: Blueprint, u: Unit) {
  return b.cases.filter((t) => t.feature === u.feature)
}
export function taskBlock(u: Unit) {
  if (!u.tasks.some((t) => !t.repair)) return "补一项开发任务"
  if (u.tasks.some((t) => !t.done)) return "完成开发或返工任务"
  return ""
}
export function recordBlock(b: Blueprint, p: Book, u: Unit, t: TestExample) {
  if (buildBasis(b) !== p.basis) return "方案有变动，先核对实施范围"
  if (p.ready < 2) return "先核对全案表结构和接口"
  if (!filled(t.input, t.expected)) return "在测试用例中补全输入和预期"
  const last = currentRun(p, u, t)
  if (last?.outcome === "fail") {
    const job = u.tasks.find((j) => j.repair === last.id)
    if (!job) return "先把这次问题安排为返工任务"
    if (!job.done) return "先完成本次返工"
  }
  return taskBlock(u)
}
export function batchList(b: Blueprint, p: Book) {
  const { units } = activeBook(b, p)
  return Array.from(new Set(units.map((u) => u.batch))).sort((a, b) => a - b)
}
export function batchStatus(b: Blueprint, p: Book, batch: number) {
  const units = activeBook(b, p).units.filter((u) => u.batch === batch)
  const tests = units.flatMap((u) =>
    testsFor(b, u).map((t) => ({ u, t, run: currentRun(p, u, t) })),
  )
  const runs = tests.flatMap(({ run }) => (run?.outcome === "pass" ? [run.id] : []))
  const tasks = units.flatMap((u) => u.tasks)
  const failed = tests.filter(({ run }) => run?.outcome === "fail").length
  const missing = units.find((u) => !testsFor(b, u).length)
  const problem = units.map(taskBlock).find(Boolean)
  const waiting = tests.filter(({ t }) => !!p.drafts[t.id]).length
  let reason = ""
  if (buildBasis(b) !== p.basis) reason = "核对方案变动"
  else if (!units.length) reason = "这一批没有模块"
  else if (p.ready < 2) reason = "先核对全部表和接口"
  else if (missing) reason = "给「" + missing.name + "」补一条用例"
  else if (problem) reason = problem
  else if (failed) reason = "有 " + failed + " 条用例需返工或复测"
  else if (waiting) reason = "还有 " + waiting + " 条实测草稿未提交"
  else if (runs.length !== tests.length)
    reason = "还有 " + (tests.length - runs.length) + " 条用例待验"
  const signed = !reason
    ? p.approvals.find(
        (a) =>
          a.batch === batch &&
          a.runs.length === runs.length &&
          a.runs.every((r, i) => r === runs[i]),
      )
    : undefined
  return { units, tests, tasks, runs, failed, reason, signed }
}
