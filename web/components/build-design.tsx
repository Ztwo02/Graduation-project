import { useState } from "react"
import { ArrowRight, Plus, Copy } from "lucide-react"
import { accessNames } from "@/lib/blueprint"
import {
  activeBook,
  blankColumn,
  blankEndpoint,
  columnTypes,
  keyNames,
  verbs,
  type Column,
  type Endpoint,
} from "@/lib/build-book"
import { callLabel, endpointProblems, isKey, tableProblems, type Problem } from "@/lib/build-checks"
import { fieldsFrom } from "@/lib/build-start"
import { sqliteSchema, sqlitePractice } from "@/lib/build-sql"
import { usePortal } from "./portal"
import { Field } from "./cs-fields"
import { More, Next, Remove, focusBuild, type Sheet } from "./build-shared"

function Problems({
  issues,
  selected,
  open,
}: {
  issues: Problem[]
  selected: string
  open: (target: string) => void
}) {
  const local = issues.filter((i) => i.target === selected)
  const other = issues.find((i) => i.target !== selected)
  if (!issues.length) return null
  return (
    <div className="cs-error" role="status">
      {local.map((i, n) => (
        <p key={n}>{i.message}</p>
      ))}
      {other && (
        <button className="text-link" onClick={() => open(other.target)}>
          查看另一处待补内容 <ArrowRight size={15} />
        </button>
      )}
    </div>
  )
}

function SQL({ sql, linked, rows }: { sql: string; linked: boolean; rows?: number }) {
  const { verify } = usePortal()
  const [busy, wait] = useState(false)
  const [status, note] = useState("")
  return (
    <More title={rows ? "试插虚构数据" : "查看全案 SQLite 建表语句"}>
      {rows ? (
        <p>
          先在空白练习库运行上面的建表语句，再运行以下语句。各表应共写入 {rows} 行。单独重跑第一条
          INSERT，观察报错和总行数。请用自己的程序另做验收。
        </p>
      ) : (
        <p>
          在空白练习库运行。日期、时间和 JSON 存成文本，布尔值为 0 或
          1。这里只生成字段、键和基础约束，表里写的业务规则需要另行实现。
        </p>
      )}
      <pre tabIndex={0} aria-label={rows ? "试插和回查语句" : "SQLite 建表语句"}>
        <code>{sql}</code>
      </pre>
      <div className="cs-actions">
        <button
          className="btn secondary"
          disabled={busy}
          onClick={async (event) => {
            const trigger = event.currentTarget
            wait(true)
            try {
              if (linked && !(await verify())) return
              if (!trigger.isConnected) return
              await navigator.clipboard.writeText(sql)
              note(rows ? "已复制虚构数据和回查语句。" : "已复制全部表的建表语句。")
            } catch {
              note("浏览器未允许复制。请手动选中上方语句。")
            } finally {
              wait(false)
            }
          }}
        >
          <Copy size={15} />
          {rows ? "复制试插语句" : "复制建表语句"}
        </button>
        <span role="status" className="tip">
          {status}
        </span>
      </div>
    </More>
  )
}
function PillList({
  label,
  list,
  selected,
  onSelect,
}: {
  label: string
  list: { id: string; title: string; note: string }[]
  selected: string
  onSelect: (id: string) => void
}) {
  if (list.length < 2) return null
  return (
    <div className="build-choices" role="group" aria-label={label}>
      {list.map((i) => (
        <button
          key={i.id}
          className="btn secondary"
          aria-pressed={i.id === selected}
          onClick={() => onSelect(i.id)}
        >
          <span>{i.title}</span>
          <span>{i.note}</span>
        </button>
      ))}
    </div>
  )
}

const roles = Object.entries(keyNames)
export function Tables({ b, p, route, paused, edit, go, show, target }: Sheet) {
  const { tables, units } = activeBook(b, p)
  const [active, choose] = useState(target)
  const table = tables.find((t) => t.entity === active) ?? tables[0]
  const e = b.entities.find((x) => x.id === table.entity)!
  const original = fieldsFrom(e.fields)
  const missing = original.filter((name) => !table.columns.some((c) => c.name.trim() === name))
  const issues = tableProblems(tables)
  const sql = sqliteSchema(tables)
  const practice = !paused && sql ? sqlitePractice(b, tables, route) : undefined
  const update = (patch: Partial<typeof table>) =>
    edit({ kind: "table", value: { ...table, ...patch } })
  function patch(c: Column, delta: Partial<Column>) {
    update({ columns: table.columns.map((x) => (x === c ? { ...x, ...delta } : x)) })
  }
  const uses = units.flatMap((u) => {
    const mode = b.access.find((a) => a.feature === u.feature && a.entity === e.id)?.mode
    return mode ? [accessNames[mode] + " · " + (u.module || u.name || "模块待填写")] : []
  })
  const ready = () => {
    if (p.ready === 0) edit({ kind: "confirm", stage: "tables" })
    show("calls")
  }
  const add = (name = "") => {
    const c = blankColumn(name)
    update({ columns: [...table.columns, c] })
    focusBuild("column-" + c.id)
  }
  return (
    <section aria-label="数据库设计">
      <div className="build-line">
        <h4 id="build-table-heading" tabIndex={-1}>
          核对 {tables.length} 张表
        </h4>
        <button className="line-link" onClick={() => go("data")}>
          增减表与读写关系
          <ArrowRight size={14} />
        </button>
      </div>
      <p className="cs-sub">每张表找出能唯一定位一行的字段。若用文件或内存，也可按记录结构填写。</p>
      <PillList
        label="选择数据表"
        selected={table.entity}
        onSelect={choose}
        list={tables.map((t, i) => ({
          id: t.entity,
          title: b.entities.find((x) => x.id === t.entity)?.name || "表 " + (i + 1),
          note: issues.some((x) => x.target === t.entity) ? "待补" : t.columns.length + " 个字段",
        }))}
      />
      <div className="build-source">
        <strong>{e.name || "未命名数据"}</strong>
        <span>{uses.join("　") || "暂未指定使用模块"}</span>
        <p>
          {e.fields || "原方案尚未写字段"}
          {e.constraint && "。" + e.constraint}
        </p>
      </div>
      {p.ready > 0 && (
        <p className="cs-hint">表已核对。改动后需重新核对表和接口，已记录的结果会保留为历史。</p>
      )}
      <div className="cs-pair build-table-meta">
        <Field
          label="表名"
          rows={1}
          value={table.name}
          set={(name) => update({ name })}
          hint="例如 bookings"
        />
        <Field
          label="表约束与单位"
          value={table.rule}
          set={(rule) => update({ rule })}
          hint="例如开始分钟小于结束分钟，结束点不占用"
        />
      </div>
      <div className="build-grid" role="group" aria-label="字段清单" key={table.entity}>
        <div className="build-grid-head" aria-hidden="true">
          <span>字段名</span>
          <span>数据类型</span>
          <span>约束</span>
          <span>外键指向</span>
        </div>
        {table.columns.map((c, i) => {
          const id = "字段 " + (i + 1)
          const refs = tables.flatMap((t) =>
            t.columns
              .filter((x) => x !== c && isKey(t, x))
              .map((x) => ({ id: x.id, label: t.name + "." + x.name })),
          )
          const used = tables.some((t) => t.columns.some((d) => d.target === c.id))
          return (
            <div className="build-grid-row" role="group" key={c.id} aria-label={id}>
              <label>
                <span>字段名</span>
                <input
                  id={"column-" + c.id}
                  aria-label={id + " 名称"}
                  value={c.name}
                  maxLength={320}
                  onChange={(ev) => patch(c, { name: ev.target.value })}
                  placeholder="例如 seatId"
                />
              </label>
              <label>
                <span>数据类型</span>
                <select
                  aria-label={id + " 类型"}
                  value={c.type}
                  onChange={(e) => patch(c, { type: e.target.value as Column["type"] })}
                >
                  {columnTypes.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>约束</span>
                <select
                  aria-label={id + " 约束"}
                  value={c.role}
                  onChange={(e) => patch(c, { role: e.target.value as Column["role"] })}
                >
                  {roles.map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>外键指向</span>
                <select
                  aria-label={id + " 外键"}
                  value={c.target}
                  onChange={(e) => patch(c, { target: e.target.value })}
                >
                  <option value="">无外键</option>
                  {c.target && !refs.some((x) => x.id === c.target) && (
                    <option value={c.target}>请重新关联</option>
                  )}
                  {refs.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>
              <Remove
                title={"删除" + id + "？"}
                label={"删除" + id}
                icon
                description={
                  "将从本表移除「" +
                  (c.name || id) +
                  "」，不改技术方案。" +
                  (used ? "已有外键指向它，删除后须重新选择。" : "删除后需手动重建。")
                }
                perform={() => {
                  update({ columns: table.columns.filter((x) => x !== c) })
                  focusBuild("build-add-field")
                }}
              />
            </div>
          )
        })}
      </div>
      <div className="cs-actions">
        <button id="build-add-field" className="text-link" onClick={() => add()}>
          <Plus size={16} />
          添加字段
        </button>
        {missing.map((name, i) => (
          <button key={i} className="text-link" onClick={() => add(name)}>
            带入原字段「{name}」
          </button>
        ))}
      </div>
      <p className="cs-hint">多列选主键时共同唯一。外键只关联同类型的单列主键或唯一字段。</p>
      <Problems
        issues={issues}
        selected={table.entity}
        open={(id) => {
          choose(id)
          focusBuild("build-table-heading")
        }}
      />
      <p className="build-exercise">
        <strong>动手验证</strong>
        {practice?.check ??
          "写下两行不同的样本。只把第二行的主键改成和第一行相同，检查能否拦住它，再试一个不存在的关联编号。"}
      </p>
      {sql && !paused && <SQL sql={sql} linked={!!route} key={sql} />}
      {practice && (
        <SQL sql={practice.sql} linked={!!route} rows={practice.count} key={practice.sql} />
      )}
      <div className="build-next">
        <span className="tip">
          {issues.length
            ? "全案还有 " + issues.length + " 处待补"
            : "类型和键由本机起草，请逐表核对。"}
        </span>
        <Next disabled={!!issues.length} click={ready}>
          {p.ready ? "查看接口设计" : "确认全部表结构"}
        </Next>
      </div>
    </section>
  )
}

export function Endpoints({ b, p, edit, go, show, target }: Sheet) {
  const { endpoints, tables } = activeBook(b, p)
  const [active, choose] = useState(target)
  const a = endpoints.find((x) => x.id === active) ?? endpoints[0]
  const f = b.features.find((x) => x.id === a.feature)!
  const fn = a.method === "CALL"
  const update = (patch: Partial<Endpoint>) => edit({ kind: "endpoint", value: { ...a, ...patch } })
  const issues = endpointProblems(b, p)
  const other = endpoints.find((x) => x.feature === a.feature && x !== a)
  const example = b.cases.find(
    (t) => t.feature === a.feature && t.input.trim() && t.expected.trim(),
  )
  const use = tables.flatMap((t) => {
    const mode = b.access.find((x) => x.feature === a.feature && x.entity === t.entity)?.mode
    return mode ? [accessNames[mode] + " " + t.name] : []
  })
  const ready = () => {
    if (p.ready === 1) edit({ kind: "confirm", stage: "endpoints" })
    show("work")
  }
  return (
    <section aria-label="接口设计">
      <div className="build-line">
        <h4 id="build-call-heading" tabIndex={-1}>
          核对 {endpoints.length} 个接口
        </h4>
        <button className="line-link" onClick={() => go("scope")}>
          调整功能与模块
          <ArrowRight size={14} />
        </button>
      </div>
      <p className="cs-sub">
        每项首版功能至少一个入口。项目内部用函数，跨服务时可换成 HTTP 请求。这里不会发起调用。
      </p>
      <PillList
        label="选择接口"
        selected={a.id}
        onSelect={choose}
        list={endpoints.map((x, i) => ({
          id: x.id,
          title: b.features.find((f) => f.id === x.feature)?.name || "接口 " + (i + 1),
          note: issues.some((y) => y.target === x.id) ? "待补 · " + (i + 1) : callLabel(x),
        }))}
      />
      <div className="build-source">
        <strong>
          {f.module || "模块待填写"} · {f.name || "功能待填写"}
        </strong>
        <span>{use.join("　") || "待指定读写关系"}</span>
        <p>{f.logic || "先在功能与模块中补充处理规则。"}</p>
      </div>
      <div className="build-line">
        <button className="line-link" onClick={() => go("data")}>
          核对原约定和读写关系
          <ArrowRight size={14} />
        </button>
        {other && (
          <Remove
            title="删除这个接口？"
            word="删除接口"
            description="只从实施设计中删除，原方案的调用约定不变。删除后无法撤销。"
            perform={() => {
              choose(other.id)
              edit({ kind: "removeEndpoint", id: a.id })
              focusBuild("build-call-heading")
            }}
          />
        )}
      </div>
      {p.ready === 2 && (
        <p className="cs-hint">接口已核对。再修改需要重新核对并复测，原记录会保留。</p>
      )}
      <div className="cs-pair build-method">
        <label className="cs-field">
          调用方式
          <select
            value={a.method}
            onChange={(e) => update({ method: e.target.value as Endpoint["method"] })}
          >
            {verbs.options.map((v) => (
              <option value={v} key={v}>
                {v === "CALL" ? "本地函数" : v}
              </option>
            ))}
          </select>
        </label>
        <Field
          label={fn ? "函数名" : "请求路径"}
          value={a.path}
          rows={1}
          set={(path) => update({ path })}
          hint={fn ? "例如 canBook" : "例如 /bookings/{id}"}
        />
      </div>
      <Field
        label={fn ? "输入参数与单位" : "请求参数与校验"}
        value={a.request}
        set={(request) => update({ request })}
        hint={fn ? "座位编号、起止分钟和有效预约列表" : "路径参数、必填字段、数据类型和单位"}
      />
      <div className="cs-pair">
        <Field
          label="正常返回"
          value={a.response}
          set={(response) => update({ response })}
          hint={fn ? "返回哪些字段，成功时会改动什么？" : "成功状态码、返回字段和示例值"}
        />
        <Field
          label="异常处理与副作用"
          value={a.error}
          set={(error) => update({ error })}
          hint="哪个条件会被拒绝？返回什么？哪些记录必须保持不变？"
        />
      </div>
      <button
        className="text-link cs-add"
        onClick={() => {
          const value = blankEndpoint(f.id)
          edit({ kind: "addEndpoint", value })
          choose(value.id)
          focusBuild("build-call-heading")
        }}
      >
        <Plus size={16} />
        给这项功能添加接口
      </button>
      <Problems
        issues={issues}
        selected={a.id}
        open={(id) => {
          choose(id)
          focusBuild("build-call-heading")
        }}
      />
      <div className="build-exercise">
        <strong>用原方案的输入走一遍</strong>
        {example ? (
          <>
            <p>{example.input}</p>
            <p>预期 · {example.expected}</p>
            <p>对照「{callLabel(a)}」的返回，能看出这次调用是否符合规则吗？</p>
          </>
        ) : (
          <p>
            先给「{f.name || "当前功能"}
            」补一组输入和预期。另试一次关键参数缺失，说明哪些数据不能改。
          </p>
        )}
        <button className="text-link" onClick={() => go("cases")}>
          调整测试用例
          <ArrowRight size={14} />
        </button>
      </div>
      <div className="build-next">
        <button className="line-link" onClick={() => show("tables")}>
          {p.ready ? "返回数据库设计" : "先确认全部表结构"}
        </button>
        <Next disabled={!p.ready || !!issues.length} click={ready}>
          {p.ready === 2 ? "查看分批开发" : "确认全部接口"}
        </Next>
      </div>
    </section>
  )
}
