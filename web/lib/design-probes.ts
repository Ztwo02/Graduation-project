import probes from "../../content/design-probes.json"
import type { Blueprint, Feature } from "./blueprint"
import { findReference, type ComputingRoute } from "./computing"

export type DesignProbe = {
  title: string
  feature: string
  difference: string
  compare: string
  risk: string
  kind: string
  input: string
  expected: string
  check: string
}
const editorial = new Map<string, DesignProbe>(Object.entries(probes))

// Never borrow a test from an optional reading or a retired direction.
// The student may have renamed a module or defined a different rule.
export function probeFor(b: Blueprint, route?: ComputingRoute) {
  if (!route || !b.origin || !findReference([route], b.origin) || route.track !== b.track) return
  const entry = editorial.get(route.item.id)
  const [first, second] = route.pattern.features
  if (
    !entry ||
    entry.title !== route.item.title ||
    entry.feature !== second.name ||
    !["edge", "invalid"].includes(entry.kind)
  )
    return
  const matches = (f: Feature, index: number) => {
    const orig = route.pattern.features[index]
    return (
      f.priority === "first" &&
      f.name === orig.name &&
      f.logic === orig.logic &&
      f.module === orig.module
    )
  }
  const original = route.pattern
  if (
    b.overview.contract !== original.contract ||
    b.entities.length !== original.data.length ||
    !b.entities.every(
      (e, i) =>
        e.name === original.data[i].name &&
        e.fields === original.data[i].fields &&
        e.constraint === original.data[i].constraint,
    )
  )
    return
  const one = b.features.find((f) => matches(f, 0)),
    two = b.features.find((f) => matches(f, 1))
  if (!one || !two) return
  for (const [i, f] of [one, two].entries()) {
    if (
      !b.entities.every(
        (e, n) =>
          (b.access.find((a) => a.feature === f.id && a.entity === e.id)?.mode ?? "none") ===
          original.data[n].access[i],
      )
    )
      return
  }
  return { entry, one, two, first, second }
}
export type Probe = ReturnType<typeof probeFor>
