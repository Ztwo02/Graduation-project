"use client"
import { useId, useState } from "react"
import { ChevronDown, ArrowDown } from "lucide-react"
import { rehearsalFor } from "@/lib/rehearsals"

export function Rehearsal({ title }: { title: string }) {
  const [selection, select] = useState("")
  const id = useId()
  const exercise = rehearsalFor(title)
  if (!exercise) return null
  const { scene, answer, explain, options } = exercise
  const correct = selection === answer
  return (
    <details className="plan-detail rehearsal">
      <summary>
        先用示例试一次
        <ChevronDown size={16} />
      </summary>
      <div>
        <p className="plan-help">以下是虚构情境。你的选择不会写入试做记录或周进度。</p>
        <strong id={id}>{scene}</strong>
        <div className="rehearsal-options" role="group" aria-labelledby={id}>
          {options.map((option, i) => (
            <button
              type="button"
              key={option}
              aria-pressed={selection === option}
              onClick={() => select(option)}
            >
              <span aria-hidden="true">{i === 0 ? "A" : "B"}</span>
              {option}
            </button>
          ))}
        </div>
        <div role="status" aria-atomic="true">
          {selection && (
            <div className="rehearsal-result" data-correct={correct}>
              <strong>{correct ? "判断正确" : "再核对一下"}</strong>
              <p>{explain}</p>
              {correct ? (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    const field = document.getElementById("trial-material")
                    field?.focus({ preventScroll: true })
                    field?.scrollIntoView({ block: "center" })
                  }}
                >
                  换成我的材料试做 <ArrowDown size={16} />
                </button>
              ) : (
                <p className="plan-help">按这条线索，试试另一个选项。</p>
              )}
            </div>
          )}
        </div>
      </div>
    </details>
  )
}
