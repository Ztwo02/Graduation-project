/** A throwaway, synthetic SQLite lab. Never open a file or a user database. */
import { DatabaseSync } from "node:sqlite"
import { localCatalog } from "../web/lib/catalog"
import { published } from "../web/lib/model"
import { computingRoutes, patternBlueprint } from "../web/lib/computing"
import { proposeBuild } from "../web/lib/build-start"
import { sqliteSchema, sqlitePractice } from "../web/lib/build-sql"

function run() {
  const [id = "study-room-01", option, ...rest] = process.argv.slice(2)
  const routes = computingRoutes(published(localCatalog))
  const route = routes.find((r) => r.item.id === id)
  if (!route || rest.length || (option && !["--sql", "--repeat"].includes(option))) {
    console.error("用法  npm run lab:db -- 方向编号 [--sql 或 --repeat]")
    console.error(routes.map((r) => r.item.id + "　" + r.item.title).join("\n"))
    process.exitCode = 1
    return
  }
  const b = patternBlueprint(route)
  const { tables } = proposeBuild(b, route).value
  const ddl = sqliteSchema(tables)
  const sample = sqlitePractice(b, tables, route)
  if (!ddl || !sample) throw Error("请核对示例表和试插数据")
  if (option === "--sql") {
    console.log(ddl + "\n\n" + sample.sql)
    return
  }
  console.log("本机练习 · " + route.item.title + " · 仅使用虚构数据")
  const db = new DatabaseSync(":memory:")
  try {
    db.exec(ddl)
    db.exec(sample.sql)
    if (option === "--repeat") {
      console.log("重跑第一条写入", sample.repeat)
      try {
        db.exec(sample.repeat)
        throw Error("重复记录意外写入，请核对主键")
      } catch (error) {
        if (!(error instanceof Error) || !error.message.includes("UNIQUE constraint failed"))
          throw error
        console.log("SQLite 返回", error.message)
      }
    }
    for (const table of tables) {
      console.log(table.name)
      console.table(db.prepare('SELECT * FROM "' + table.name + '"').all())
    }
    console.log(sample.check)
    console.log("临时库随进程关闭。练习不会写入工作台，验收时请另行运行自己的实现。")
  } finally {
    db.close()
  }
}
run()
