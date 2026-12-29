import type { Blueprint } from "./blueprint"
import type { Table } from "./build-book"
import { findColumn, tableProblems } from "./build-checks"
import { matchingLesson } from "./build-start"
import type { ComputingRoute } from "./computing"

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

function literal(value: string | number | null) {
  if (value === null) return "NULL"
  if (typeof value === "number") return String(value)
  return "'" + value.replaceAll("'", "''") + "'"
}

// Only editorial fixtures enter VALUES. No raw SQL, field samples, notes
// or personal data from the student are copied into the exercise.
export function sqlitePractice(b: Blueprint, tables: Table[], route?: ComputingRoute) {
  const lesson = matchingLesson(b, tables, route)
  if (!lesson || tableProblems(tables).length) return
  const inserts: string[] = [],
    reads: string[] = []
  const count = lesson.tables.reduce((n, t) => n + t.rows.length, 0)
  const pending = [...lesson.tables]
  while (pending.length) {
    const index = pending.findIndex((def) =>
      Object.values(def.references ?? {}).every(
        (ref) => !pending.some((t) => ref.split(".")[0] === t.name),
      ),
    )
    if (index < 0) return
    const [def] = pending.splice(index, 1)
    const table = tables.find((t) => t.name === def.name)!
    const names = table.columns.map((c) => quote(c.name)).join(", ")
    const into = "INSERT INTO " + quote(def.name) + " (" + names + ") VALUES"
    for (const row of def.rows) {
      if (row.length !== table.columns.length) return
      inserts.push(into + "\n  (" + row.map(literal).join(", ") + ");")
    }
    reads.push("SELECT * FROM " + quote(def.name) + ";")
  }
  return {
    count,
    check: lesson.check,
    repeat: inserts[0],
    sql: ["PRAGMA foreign_keys = ON;", "BEGIN;", ...inserts, "COMMIT;", ...reads].join("\n"),
  }
}
