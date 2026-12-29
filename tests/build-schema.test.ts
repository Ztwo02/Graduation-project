import { test } from "node:test"
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { localCatalog } from "../web/lib/catalog"
import { computingRoutes, patternBlueprint } from "../web/lib/computing"
import { newFeature, ownBlueprint } from "../web/lib/blueprint"
import { applyBuild } from "../web/lib/build-apply"
import {
  blankColumn,
  buildAction,
  bookSchema,
  matchesBuild,
  type Table,
  type Column,
} from "../web/lib/build-book"
import { tableProblems, endpointProblems } from "../web/lib/build-checks"
import { sqliteSchema, sqlitePractice } from "../web/lib/build-sql"
import { lessonFor, proposeBuild, canStart } from "../web/lib/build-start"

const routes = computingRoutes(localCatalog)
test("24 个方向的全案数据字典可在独立空库建表，接口按每项首版功能覆盖", () => {
  const count = { tables: 0, calls: 0, refs: 0 }
  assert.equal(routes.length, 24)
  for (const route of routes) {
    const b = patternBlueprint(route)
    const details = lessonFor(b, route)!
    const edit = proposeBuild(b, route)
    const book = bookSchema.parse(
      applyBuild(
        b,
        undefined,
        buildAction.parse({
          type: "implement",
          key: b.key,
          before: null,
          revision: crypto.randomUUID(),
          edit,
        }),
      ),
    )
    assert.equal(book.ready, 0)
    assert.equal(book.runs.length, 0)
    assert.equal(book.tables.length, b.entities.length)
    assert.equal(book.tables.length, details.tables.length)
    assert.deepEqual(tableProblems(book.tables), [], route.item.id)
    assert.deepEqual(endpointProblems(b, book), [], route.item.id)
    assert.ok(details.check.length > 18)
    for (const [i, t] of book.tables.entries()) {
      const def = details.tables[i]
      const columns = t.columns.map((c) => c.name)
      assert.deepEqual(columns, b.entities[i].fields.split(", "))
      assert.equal(def.entity, b.entities[i].name)
      assert.equal(def.name, t.name)
      assert.deepEqual(
        t.columns.filter((c) => c.role === "primary").map((c) => c.name),
        def.primary,
      )
      assert.deepEqual(
        t.columns.filter((c) => c.role === "optional").map((c) => c.name),
        def.optional ?? [],
      )
      assert.equal(
        t.columns.filter((c) => c.target).length,
        Object.keys(def.references ?? {}).length,
      )
    }
    assert.equal(book.endpoints.length, 2)
    assert.equal(book.units.length, 2)
    for (const [i, unit] of book.units.entries()) {
      assert.equal(unit.name, details.operations[i].feature)
      assert.equal(unit.tasks[0].action, details.operations[i].action)
      assert.ok(unit.tasks.every((t) => !t.done && t.action.trim() && t.proof.trim()))
      assert.equal(unit.feature, book.endpoints[i].feature)
      assert.equal(unit.feature, b.features[i].id)
    }
    const db = new DatabaseSync(":memory:")
    try {
      const ddl = sqliteSchema(book.tables)!
      db.exec(ddl)
      count.tables += book.tables.length
      count.calls += book.endpoints.length
      for (const t of book.tables) {
        const cols = db.prepare("SELECT name, pk FROM pragma_table_info(?)").all(t.name)
        const refs = db.prepare("SELECT * FROM pragma_foreign_key_list(?)").all(t.name)
        assert.deepEqual(
          cols.map((c) => c.name),
          t.columns.map((c) => c.name),
        )
        assert.deepEqual(
          cols.filter((c) => c.pk).map((c) => c.name),
          t.columns.filter((c) => c.role === "primary").map((c) => c.name),
        )
        assert.equal(refs.length, t.columns.filter((c) => c.target).length)
        count.refs += refs.length
      }
      assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), [])
      if (route.item.id === "faculty-01") {
        const sql = "INSERT INTO applications VALUES ('request-1','t1','student-1','ok')"
        assert.throws(() => db.exec(sql), /FOREIGN KEY/)
        db.exec("INSERT INTO topics VALUES ('t1', 1, 1)")
        db.exec(sql)
        assert.throws(() => db.exec(sql), /UNIQUE/)
      }
      if (route.item.id === "study-room-01") {
        db.exec(
          "INSERT INTO bookings VALUES ('r1','A',540,600,'active'),('r2','A',600,660,'active')",
        )
        assert.throws(
          () => db.exec("INSERT INTO bookings VALUES ('r1','B',720,750,'active')"),
          /UNIQUE/,
        )
      }
    } finally {
      db.close()
    }
  }
  assert.deepEqual([count.tables, count.calls], [42, 48])
  assert.ok(count.refs >= 6)
})

test("外键引用单列唯一列，组合作主键、类型不符、悬空及同名都有定位提示", () => {
  const seed = { ...blankColumn("id"), role: "primary" as const }
  const other = { ...blankColumn("key"), target: seed.id }
  const table = (name: string, ...columns: Column[]): Table => ({
    entity: crypto.randomUUID(),
    name,
    columns,
    rule: "不允许重复",
  })
  const t = table("table", seed)
  const u = table("from", { ...blankColumn("用户编号"), role: "primary" }, other)
  const problems = (a: Table, b: Table) =>
    tableProblems([a, b])
      .map((p) => p.message)
      .join("/")
  assert.equal(problems(t, u), "")
  assert.match(problems(t, { ...u, name: "TABLE " }), /同名/)
  assert.match(
    problems(t, { ...u, columns: [u.columns[0], { ...other, type: "INTEGER" }] }),
    /类型一致/,
  )
  assert.match(
    problems({ ...t, columns: [seed, { ...blankColumn("date"), role: "primary" }] }, u),
    /单列主键/,
  )
  assert.match(problems({ ...t, columns: [] }, u), /主键.*外键/)
  assert.match(
    problems(t, { ...u, columns: [u.columns[0], { ...other, name: "用户编号" }] }),
    /名称重复/,
  )
  assert.ok(sqliteSchema([t, u]))
  assert.equal(sqliteSchema([{ ...t, name: "sqlite_stat1" }]), undefined)
})

test("SQL 只有封闭类型与合法标识符，不插入学生的约束、调用样本或换行", () => {
  const { tables } = proposeBuild(patternBlueprint(routes[0]), routes[0]).value
  const x = tables[0]
  assert.equal(sqliteSchema([{ ...x, name: 'x"; DROP TABLE y;--' }]), undefined)
  assert.equal(
    sqliteSchema([{ ...x, columns: [{ ...x.columns[0], name: "x\n More" }] }]),
    undefined,
  )
  const sql = sqliteSchema([{ ...x, rule: "私人写法，DROP TABLE bookings" }])!
  assert.doesNotMatch(sql, /私人|DROP/)
  assert.match(sql, /PRIMARY KEY/)
  const db = new DatabaseSync(":memory:")
  try {
    db.exec(
      sqliteSchema([
        { ...x, columns: [x.columns[0], { ...blankColumn("flag"), type: "BOOLEAN" }] },
      ])!,
    )
    assert.throws(() => db.exec("INSERT INTO bookings VALUES ('b',2)"), /CHECK/)
    db.exec("INSERT INTO bookings VALUES ('b',1)")
  } finally {
    db.close()
  }
})

test("自拟题目不套用参考案例，以原字段生成可纠正的草稿，同名模块同批起步", () => {
  const r = routes[0],
    b = ownBlueprint("来自社团的借用请求", "web")
  b.reading = patternBlueprint(r).origin
  b.entities[0].fields = "id，数量、借用人；归还时间"
  b.overview.contract = "borrow(id, from, to) → 借用状态"
  b.features[0].module = "登记"
  b.features.push({ ...newFeature(), module: "登记" })
  const d = proposeBuild(b, r).value
  assert.equal(lessonFor(b, r), undefined)
  assert.equal(d.tables[0].name, "")
  assert.equal(d.tables[0].columns.length, 4)
  assert.equal(d.endpoints[0].path, "borrow")
  assert.equal(d.endpoints[1].request, "")
  assert.equal(d.units[0].batch, d.units[1].batch)
  assert.doesNotMatch(JSON.stringify(d), /座位|bookings|rebook/)
  assert.ok(canStart(b))
  assert.ok(!canStart({ ...b, entities: [] }))
  assert.ok(!canStart({ ...b, features: [] }))
  const seed = patternBlueprint(r)
  seed.features[1].logic = "我修改过这条规则"
  seed.entities[0].fields = "a,b"
  assert.equal(proposeBuild(seed, r).value.endpoints[1].path, "")
  assert.equal(proposeBuild(seed, r).value.tables[0].name, "预约")
  assert.equal(lessonFor(seed), undefined)
})

test("手动改为 HTTP 时校验路径并识别参数别名，不等同于真实请求", () => {
  const r = routes[0],
    b = patternBlueprint(r)
  const p = applyBuild(b, undefined, {
    type: "implement",
    key: b.key,
    revision: crypto.randomUUID(),
    before: null,
    edit: proposeBuild(b, r),
  })!
  const [one, two] = p.endpoints
  const issues = () =>
    endpointProblems(b, p)
      .map((i) => i.message)
      .join("/")
  one.method = two.method = "POST"
  one.path = "/bookings/{id}"
  two.path = "/bookings/{bookingId}"
  assert.match(issues(), /只能定义一次/)
  two.method = "DELETE"
  assert.equal(issues(), "")
  for (const path of ["https://host/secret", "/bookings?token=x", "/../file", "/id/{}/"]) {
    one.path = path
    assert.match(issues(), /路径/)
  }
  one.path = "/bookings"
  one.error = "  "
  assert.match(issues(), /失败/)
  b.access = []
  assert.match(issues(), /写入/)
})

test("增补子表时外键保留父表的实际字段标识，不能猜测重命名的目标", () => {
  const r = routes.find((r) => r.item.id === "faculty-01")!
  const b = patternBlueprint(r)
  const first = { ...b, entities: b.entities.slice(0, 1) }
  const partial = applyBuild(first, undefined, {
    type: "implement",
    key: b.key,
    before: null,
    revision: crypto.randomUUID(),
    edit: proposeBuild(first, r),
  })!
  partial.tables[0].name = "edited_topics"
  const add = () =>
    applyBuild(b, partial, {
      type: "implement",
      key: b.key,
      before: partial.revision,
      revision: crypto.randomUUID(),
      edit: proposeBuild(b, r),
    })!
  const p = add()
  assert.equal(p.tables[0].name, "edited_topics")
  assert.equal(p.tables[1].columns[1].target, partial.tables[0].columns[0].id)
  assert.match(sqliteSchema(p.tables)!, /REFERENCES "edited_topics"/)
  partial.tables[0].columns[0].name = "renamed"
  assert.match(tableProblems(add().tables)[0].message, /请重新选择外键/)
})
test("缺少表、模块或接口的实施稿先补齐范围，不将不完整方案当作已通过", () => {
  const r = routes[0],
    b = patternBlueprint(r)
  const p = applyBuild(b, undefined, {
    type: "implement",
    key: b.key,
    before: null,
    revision: crypto.randomUUID(),
    edit: proposeBuild(b, r),
  })!
  for (const field of ["tables", "endpoints", "units"] as const) {
    const incomplete = { ...p, [field]: [], ready: 2 }
    assert.ok(!matchesBuild(b, incomplete))
    const restored = applyBuild(b, incomplete, {
      type: "implement",
      key: b.key,
      before: p.revision,
      revision: crypto.randomUUID(),
      edit: proposeBuild(b, r),
    })!
    assert.ok(matchesBuild(b, restored))
    assert.equal(restored.ready, 0)
  }
})

test("24 组虚构数据可直接写入空库，90 行逐值回查，重复插入由主键拦截", () => {
  let rows = 0
  for (const route of routes) {
    const b = patternBlueprint(route)
    const { tables } = proposeBuild(b, route).value
    const lab = sqlitePractice(b, tables, route)!
    assert.ok(lab, route.item.id)
    const db = new DatabaseSync(":memory:")
    try {
      db.exec(sqliteSchema(tables)!)
      db.exec(lab.sql)
      assert.throws(() => db.exec(lab.repeat), /UNIQUE constraint failed/)
      assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), [])
      let count = 0
      for (const t of lessonFor(b, route)!.tables) {
        const actual = db
          .prepare('SELECT * FROM "' + t.name + '"')
          .all()
          .map(Object.values)
        assert.deepEqual(actual, t.rows, route.item.id + " " + t.name)
        count += actual.length
      }
      assert.equal(count, lab.count)
      rows += count
      if (route.item.id === "study-room-01") {
        const overlap = db.prepare(
          "SELECT bookingId FROM bookings WHERE seatId = ? AND status = 'active' AND startMin < ? AND endMin > ?",
        )
        assert.deepEqual(
          overlap.all("A", 630, 570).map((x) => x.bookingId),
          ["B01"],
        )
        assert.deepEqual(overlap.all("A", 660, 600), [])
      }
    } finally {
      db.close()
    }
  }
  assert.equal(rows, 90)
})
test("学生改动结构、业务约束或引用后不再套用虚构插入语句", () => {
  const route = routes.find((r) => r.item.id === "faculty-01")!
  const b = patternBlueprint(route),
    { tables } = proposeBuild(b, route).value
  const trial = () => sqlitePractice(b, tables, route)
  assert.ok(trial())
  assert.ok(!sqlitePractice(b, tables))
  for (const patch of [
    { type: "INTEGER" as const },
    { role: "optional" as const },
    { target: "" },
    { name: "other" },
  ]) {
    const col = tables[1].columns[1]
    tables[1].columns[1] = { ...col, ...patch }
    assert.ok(!trial())
    tables[1].columns[1] = col
  }
  const original = tables[0].name
  tables[0].name = "custom"
  assert.ok(!trial())
  tables[0].name = original
  b.overview.ask = "不能进入练习的文字"
  assert.doesNotMatch(trial()!.sql, /不能进入/)
  tables[0].rule = "私人备注"
  assert.ok(!trial())
  assert.ok(sqliteSchema(tables))
})
