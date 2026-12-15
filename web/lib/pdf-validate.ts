import { formFields, type Draft } from "./shelf"
export class ExportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ExportError"
  }
}
export function checkDraft(draft: Draft) {
  return formFields.flatMap((f) => {
    const value = draft[f.key]
    if (value.length > f.limit) return [f.label + "超过 " + f.limit + " 字，请精简后再导出。"]
    if (value.split(/\r?\n/).length > 5) return [f.label + "换行过多，请压缩到五行以内。"]
    return []
  })
}
