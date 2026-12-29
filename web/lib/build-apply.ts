import type { Blueprint } from "./blueprint"
import {
  activeBook,
  matchesBuild,
  bookSchema,
  type Book,
  type BuildAction,
  type BuildEdit,
  type Unit,
} from "./build-book"
import {
  batchStatus,
  currentRun,
  endpointProblems,
  recordBlock,
  sameTest,
  tableProblems,
} from "./build-checks"

function start(
  b: Blueprint,
  value: Extract<BuildEdit, { kind: "start" }>["value"],
  revision: string,
  p?: Book,
): Book | undefined {
  const features = b.features.filter((f) => f.priority === "first")
  if (
    !matchesBuild(b, value) ||
    (p && matchesBuild(b, p)) ||
    b.entities.length !== value.tables.length ||
    features.length !== value.units.length ||
    value.units.some((u) => u.tasks.some((t) => t.done || t.repair))
  )
    return

  // Merge by source ID only. Old wording and inactive rows survive a scope
  // change. No old test can silently pass against the new edition.
  const units = value.units.map((u) => {
    const prev = p?.units.find((x) => x.feature === u.feature)
    return prev ? { ...u, epoch: prev.epoch, tasks: prev.tasks, batch: prev.batch } : { ...u }
  })
  for (const unit of units) {
    const peer = units.find(
      (u) =>
        u.module.trim() === unit.module.trim() && p?.units.some((old) => old.feature === u.feature),
    )
    if (peer) unit.batch = peer.batch
  }
  // A newly added child can reference an already edited parent. Link only
  // to an unambiguous original column on the same entity. Missing or renamed
  // targets stay invalid until the student explicitly reconnects them.
  const savedIds = new Map<string, string>()
  for (const table of value.tables) {
    const prev = p?.tables.find((t) => t.entity === table.entity)
    if (!prev) continue
    for (const c of table.columns) {
      const matching = prev.columns.filter((x) => x.name.trim() === c.name.trim())
      if (matching.length === 1) savedIds.set(c.id, matching[0].id)
    }
  }
  const additions = value.tables
    .filter((t) => !p?.tables.some((old) => old.entity === t.entity))
    .map((t) => ({
      ...t,
      columns: t.columns.map((c) => ({ ...c, target: savedIds.get(c.target) ?? c.target })),
    }))
  const parsed = bookSchema.safeParse({
    revision,
    basis: value.basis,
    ready: 0,
    edition: (p?.edition ?? 0) + 1,
    units: [...units, ...(p?.units ?? []).filter((u) => !features.some((f) => f.id === u.feature))],
    tables: [...(p?.tables ?? []), ...additions],
    endpoints: [
      ...(p?.endpoints ?? []),
      ...value.endpoints.filter((a) => !p?.endpoints.some((old) => old.feature === a.feature)),
    ],
    drafts: p?.drafts ?? {},
    runs: p?.runs ?? [],
    approvals: [],
  })
  return parsed.success ? parsed.data : undefined
}
function reviseSpec(p: Book, tables = false) {
  return {
    ...p,
    ready: tables ? 0 : Math.min(p.ready, 1),
    approvals: [],
    edition: p.edition + (p.ready === 2 ? 1 : 0),
  }
}
type JobEdit = Extract<BuildEdit, { kind: "job" | "addJob" | "removeJob" | "moveJob" }>
function changeJob(b: Blueprint, p: Book, unit: Unit, e: JobEdit): Unit | undefined {
  const tasks = [...unit.tasks]
  if (e.kind === "addJob") {
    const t = e.value
    if (t.done || p.units.some((u) => u.tasks.some((j) => j.id === t.id))) return
    if (t.repair) {
      const run = p.runs.find((r) => r.id === t.repair)
      const test = b.cases.find((c) => c.id === run?.test.id && c.feature === unit.feature)
      if (
        !test ||
        run?.outcome !== "fail" ||
        currentRun(p, unit, test) !== run ||
        tasks.some((j) => j.repair === t.repair)
      )
        return
    }
    const invalidate =
      !t.repair &&
      p.runs.some(
        (r) => r.test.feature === unit.feature && r.epoch === unit.epoch && r.edition === p.edition,
      )
    return { ...unit, tasks: [...tasks, t], epoch: unit.epoch + (invalidate ? 1 : 0) }
  }
  const i = tasks.findIndex((j) => j.id === e.id)
  const job = tasks[i]
  if (!job) return
  if (e.kind === "moveJob") {
    const dest = i + (e.down ? 1 : -1)
    if (!tasks[dest]) return
    tasks.splice(dest, 0, ...tasks.splice(i, 1))
    return { ...unit, tasks }
  }
  if (e.kind === "removeJob") {
    tasks.splice(i, 1)
  } else {
    const value = { ...job, ...e.patch }
    if (value.action !== job.action || value.proof !== job.proof) value.done = false
    if (value.done && (p.ready !== 2 || !value.action.trim() || !value.proof.trim())) return
    tasks[i] = value
  }
  // Changing completed work requires fresh observations for this feature.
  const reopen = job.done && (e.kind === "removeJob" || !tasks[i].done)
  return { ...unit, tasks, epoch: unit.epoch + (reopen ? 1 : 0) }
}

export function applyBuild(
  b: Blueprint,
  p: Book | undefined,
  action: BuildAction,
): Book | undefined {
  const { edit: e, revision, before } = action
  if (action.key !== b.key || (p?.revision ?? null) !== before || before === revision) return p
  if (e.kind === "clear") return
  if (e.kind === "start") return start(b, e.value, revision, p) ?? p
  if (!p || !matchesBuild(b, p)) return p
  const { units, tables, endpoints } = activeBook(b, p)
  const live = (id: string) => units.find((u) => u.feature === id)
  const except = (n: number) => p.approvals.filter((a) => a.batch !== n)
  switch (e.kind) {
    case "table": {
      const t = e.value
      if (!tables.some((x) => x.entity === t.entity)) return p
      const ids = t.columns.map((c) => c.id)
      if (
        new Set(ids).size !== ids.length ||
        p.tables.some(
          (old) => old.entity !== t.entity && old.columns.some((c) => ids.includes(c.id)),
        )
      )
        return p
      return {
        ...reviseSpec(p, true),
        revision,
        tables: p.tables.map((x) => (x.entity === t.entity ? t : x)),
      }
    }
    case "endpoint":
      if (!endpoints.some((a) => a.id === e.value.id && a.feature === e.value.feature)) return p
      return {
        ...reviseSpec(p),
        revision,
        endpoints: p.endpoints.map((a) => (a.id === e.value.id ? e.value : a)),
      }
    case "addEndpoint":
      return live(e.value.feature) && !p.endpoints.some((a) => a.id === e.value.id)
        ? { ...reviseSpec(p), revision, endpoints: [...p.endpoints, e.value] }
        : p
    case "removeEndpoint": {
      const a = endpoints.find((x) => x.id === e.id)
      if (!a || !endpoints.some((x) => x.feature === a.feature && x.id !== e.id)) return p
      return { ...reviseSpec(p), revision, endpoints: p.endpoints.filter((x) => x.id !== e.id) }
    }
    case "confirm": {
      if (tableProblems(tables).length) return p
      if (e.stage === "tables") return p.ready === 0 ? { ...p, revision, ready: 1 } : p
      return p.ready === 1 && !endpointProblems(b, p).length ? { ...p, revision, ready: 2 } : p
    }
    case "batch": {
      const u = live(e.feature)
      if (
        !u ||
        e.batch === u.batch ||
        e.batch > Math.max(units.length, ...units.map((t) => t.batch))
      )
        return p
      return {
        ...p,
        revision,
        approvals: except(u.batch).filter((a) => a.batch !== e.batch),
        units: p.units.map((x) =>
          live(x.feature) && x.module.trim() === u.module.trim() ? { ...x, batch: e.batch } : x,
        ),
      }
    }
    case "addJob":
    case "removeJob":
    case "moveJob":
    case "job": {
      const u = live(e.feature)
      if (!u) return p
      const value = changeJob(b, p, u, e)
      if (!value) return p
      return {
        ...p,
        revision,
        approvals: except(u.batch),
        units: p.units.map((x) => (x === u ? value : x)),
      }
    }
    case "observe": {
      const n = e.value,
        t = n.test
      const u = live(t.feature)
      if (
        !u ||
        !b.cases.some((c) => sameTest(c, t)) ||
        !t.input.trim() ||
        !t.expected.trim() ||
        recordBlock(b, p, u, t) ||
        n.edition !== p.edition ||
        n.epoch !== u.epoch
      )
        return p
      return { ...p, revision, drafts: { ...p.drafts, [t.id]: n }, approvals: except(u.batch) }
    }
    case "discard": {
      if (!p.drafts[e.id]) return p
      const drafts = { ...p.drafts }
      delete drafts[e.id]
      return { ...p, revision, drafts }
    }
    case "record": {
      const n = p.drafts[e.id]
      if (
        !n ||
        !n.outcome ||
        !n.actual.trim() ||
        !n.evidence.trim() ||
        p.runs.some((r) => r.id === revision)
      )
        return p
      const t = b.cases.find((c) => sameTest(c, n.test)),
        u = live(n.test.feature)
      if (!u || !t || n.edition !== p.edition || n.epoch !== u.epoch || recordBlock(b, p, u, t))
        return p
      const previous = p.runs.find((r) => r.test.id === e.id)
      const fix = u.tasks.find((j) => j.repair && j.repair === previous?.id && j.done)
      const run = {
        ...n,
        id: revision,
        at: e.at,
        module: u.module,
        name: u.name,
        batch: u.batch,
        outcome: n.outcome,
        ...(previous ? { previous: previous.id } : {}),
        ...(fix ? { change: fix.action } : {}),
      }
      const drafts = { ...p.drafts }
      delete drafts[e.id]
      return { ...p, revision, drafts, runs: [run, ...p.runs], approvals: except(u.batch) }
    }
    case "sign": {
      const state = batchStatus(b, p, e.batch)
      if (
        state.reason ||
        state.signed ||
        !e.runs.length ||
        e.runs.length !== state.runs.length ||
        !e.runs.every((r, i) => r === state.runs[i])
      )
        return p
      return {
        ...p,
        revision,
        approvals: [...except(e.batch), { batch: e.batch, at: e.at, runs: e.runs }],
      }
    }
    case "reopen":
      return { ...p, revision, approvals: except(e.batch) }
  }
}
