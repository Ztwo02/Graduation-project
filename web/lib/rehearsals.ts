import entries from "../../content/rehearsals.json"

// Editorial examples stay outside the catalogue sent to the exhibition and
// the data sent to the model. A renamed focus never borrows another exercise.
type Example = {
  scene: string
  answer: string
  alternative: string
  explain: string
  columns: string[]
}
const examples = new Map<string, Example>(Object.entries(entries))

export function rehearsalFor(title: string) {
  const task = examples.get(title)
  if (!task) return
  const { answer, alternative } = task
  // Deterministic order keeps the keyboard and rendered options in sync.
  const options = task.scene.length % 2 ? [alternative, answer] : [answer, alternative]
  return { ...task, options }
}

// Only the reviewed, plain column names enter the file. Never serialize
// user input, exercise answers, source excerpts or model text as cells.
export function blankSheet(title: string) {
  const columns = examples.get(title)?.columns
  if (!columns?.length || !columns.every((c) => /^[\p{L}0-9]{1,12}$/u.test(c))) return
  return "\uFEFF" + columns.join(",") + "\r\n"
}
