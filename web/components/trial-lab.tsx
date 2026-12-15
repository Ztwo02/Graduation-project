"use client"

import { useRef, useState, type ReactNode } from "react"
import { Check, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react"
import {
  booking,
  clockTime,
  fold,
  panels,
  slots,
  terms,
  payers,
  classify,
  type Lab,
  type Payer,
  type Slot,
  type Seat,
} from "@/lib/labs"

interface Attempt {
  sample: string
  tryNext: string
  input: string
  result: string
  explain: string
  correct: boolean
}
interface ExerciseProps {
  record: (attempt: Attempt) => void
  adjust: () => void
}

// This component intentionally receives no student project or storage writer.
// Repeatable, fictional examples disappear on exit.
export function TrialLab({ lab, finish }: { lab: Lab; finish: ReactNode }) {
  const [history, setHistory] = useState<(Attempt & { no: number })[]>([])
  const [changed, setChanged] = useState(false)
  const adjust = () => setChanged(true)
  const [stamp, reset] = useState(0)
  const result = useRef<HTMLDivElement>(null)
  const last = history.at(-1)
  function record(attempt: Attempt) {
    setHistory((list) => [...list.slice(-2), { ...attempt, no: (list.at(-1)?.no ?? 0) + 1 }])
    setChanged(false)
    requestAnimationFrame(() => {
      const node = result.current
      if (node && node.getBoundingClientRect().bottom > window.innerHeight - 10)
        node.scrollIntoView({ block: "nearest" })
    })
  }
  const distinct = new Set(history.map((h) => h.sample)).size
  return (
    <div className="trial-lab">
      <div className="lab-caption">
        <span>虚构练习 · 不写入试做记录</span>
        <button
          type="button"
          className="text-link"
          onClick={() => {
            reset((t) => t + 1)
            setHistory([])
          }}
        >
          <RotateCcw size={14} />
          重新试
        </button>
      </div>
      <p className="lab-instructions">{lab.intro}</p>
      <div key={stamp}>
        {lab.id === "study-room-01" ? (
          <SeatTest record={record} adjust={adjust} />
        ) : lab.id === "xiangbo-02" ? (
          <FolderTest record={record} adjust={adjust} />
        ) : (
          <TermsTest record={record} adjust={adjust} />
        )}
      </div>
      <div aria-live="polite" aria-atomic="true" ref={result}>
        {last && !changed && (
          <div className="lab-reply" data-right={last.correct}>
            <h4>
              {last.correct ? "判断正确" : "再核对一下"} · {last.result}
            </h4>
            <p>
              {last.input}。{last.explain}
            </p>
          </div>
        )}
      </div>
      {history.length > 0 && (
        <div className="lab-history">
          <h4>刚才的试验</h4>
          <ol>
            {history.map(({ input, result, correct, no }) => (
              <li key={no}>
                <span>{String(no).padStart(2, "0")}</span>
                <span>{input}</span>
                <strong>{result}</strong>
                <span>{correct ? "判断相符" : "判断不同"}</span>
              </li>
            ))}
          </ol>
          <p>
            {distinct < 2
              ? last?.tryNext
              : lab.id === "study-room-01"
                ? "核对每一步只改了时间还是只换了座位。这里按顺序试订，还不能判断多人同时提交的情况。"
                : lab.id === "xiangbo-02"
                  ? "记下问题和图第一次相邻的面号。看得到配图，仍不代表读者能看懂纹样。"
                  : "把垫付和最终承担分两列，给每项判断留一句依据。没有说明也可以记录。"}
          </p>
        </div>
      )}
      <div className="actions lab-finish">{finish}</div>
    </div>
  )
}

function Predict({
  yes,
  no,
  submit,
}: {
  yes: string
  no: string
  submit: (pick: boolean) => void
}) {
  return (
    <div className="lab-predict" role="group" aria-label="选一个判断，查看本次结果">
      <strong>你的判断</strong>
      <button type="button" className="btn secondary" onClick={() => submit(true)}>
        {yes}
      </button>
      <button type="button" className="btn secondary" onClick={() => submit(false)}>
        {no}
      </button>
    </div>
  )
}

function SeatTest({ record, adjust }: ExerciseProps) {
  const [seat, choose] = useState<Seat>("A")
  const [start, setStart] = useState(60)
  const time = clockTime(start)
  const submit = (pick: boolean) => {
    const { pass, reason } = booking(seat, start)
    record({
      sample: seat + time,
      tryNext:
        seat === "B"
          ? "保留起始时间，换成 A 座再试一次。"
          : "保持 A 座，把起始时间换成 " + (start === 60 ? "09:59" : "10:00") + "，再判断一次。",
      input: seat + " 座 " + time + " 至 11:00",
      result: pass ? "允许预约" : "时段冲突",
      correct: pass === pick,
      explain: reason,
    })
  }
  return (
    <>
      <div
        className="seat-chart"
        role="img"
        aria-label={"A 座已占 09:00 至 10:00。模拟申请 " + seat + " 座 " + time + " 至 11:00。"}
      >
        <div className="seat-axis" aria-hidden="true">
          {[0, 30, 60, 90, 120].map((i) => (
            <span key={i}>{clockTime(i)}</span>
          ))}
        </div>
        <div className="seat-event">
          <span>已约 A</span>
          <div>
            <div className="seat-block">09:00 – 10:00</div>
          </div>
        </div>
        <div className="seat-event">
          <span>申请 {seat}</span>
          <div>
            <div className="seat-apply" style={{ insetInlineStart: (start / 120) * 100 + "%" }}>
              {time} – 11:00
            </div>
          </div>
        </div>
      </div>
      <div className="lab-adjust">
        <fieldset>
          <legend>申请座位</legend>
          <div className="options">
            {(["A", "B"] as const).map((s) => (
              <button
                key={s}
                type="button"
                className="choice"
                aria-pressed={seat === s}
                onClick={() => {
                  if (seat !== s) adjust()
                  choose(s)
                }}
              >
                {s} 座
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>从几点开始？</legend>
          <div className="options">
            {[30, 59, 60, 61].map((t) => (
              <button
                key={t}
                type="button"
                className="choice"
                aria-pressed={t === start}
                onClick={() => {
                  if (start !== t) adjust()
                  setStart(t)
                }}
              >
                {clockTime(t)}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      <Predict yes="能预约" no="会冲突" submit={submit} />
    </>
  )
}

function Motif({ full }: { full: boolean }) {
  return (
    <svg
      viewBox="0 0 150 94"
      className="fold-drawing"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
    >
      {full ? (
        <>
          <path d="M10 20 Q15 66 53 74 H97 Q135 66 140 20 Z" fill="white" />
          <ellipse cx="75" cy="20" rx="65" ry="8" fill="white" />
          <path d="M52 74 V81 Q75 87 98 81V74 M18 42 Q75 56 132 42 M26 51 Q75 64 124 51" />
          <path
            d="M19 33 Q31 47 42 36 Q53 51 64 38 Q75 51 86 38 Q97 51 108 36 Q119 47 131 33"
            strokeWidth={3.5}
          />
        </>
      ) : (
        <>
          <path d="M6 18 Q75 35 144 18 M6 64 Q75 81 144 64 M9 72 Q75 89 141 72" />
          <path d="M9 35 Q19 70 42 41 Q57 77 75 43 Q93 77 108 41 Q131 70 141 35" strokeWidth={4} />
          {[24, 58, 92, 126].map((x, i) => (
            <circle
              key={i}
              cx={x}
              cy={[35, 41, 41, 35][i]}
              r="3.5"
              fill="currentColor"
              stroke="none"
            />
          ))}
        </>
      )}
    </svg>
  )
}
function FolderTest({ record, adjust }: ExerciseProps) {
  const [left, setLeft] = useState(3)
  const [slot, setSlot] = useState<Slot>(5)
  const { visible, showsBoth, reason } = fold(left, slot)
  const submit = (answer: boolean) =>
    record({
      sample: slot + "-" + left,
      tryNext:
        slot === 5
          ? "把局部图移到第 4 面，再翻到第 3、4 面试一次。"
          : showsBoth
            ? "局部图放回第 5 面，保持当前翻页位置，再判断一次。"
            : "保持局部图的位置，翻到问题和局部图相邻的两面。",
      input: "局部在第 " + slot + " 面，翻到 " + left + "、" + (left + 1) + " 面",
      result: showsBoth ? "同时可见" : "不能同看",
      correct: answer === showsBoth,
      explain: reason,
    })
  const label = (n: number) => (n === slot ? "局部图" : panels[n - 1])
  return (
    <>
      <div className="fold-stage">
        <div className="fold-strip" aria-hidden="true">
          {panels.map((_, i) => (
            <span key={i} data-show={visible.includes(i + 1)}>
              <b>{i + 1}</b> {label(i + 1)}
            </span>
          ))}
        </div>
        <div className="fold-pages" aria-live="polite" aria-atomic="true">
          {visible.map((n) => (
            <div key={n} className="fold-page">
              <span>
                第 {n} 面 · {label(n)}
              </span>
              {n === 3 ? (
                <strong>
                  四个圆点
                  <br />
                  分别落在弧线的哪一侧？
                </strong>
              ) : n === slot ? (
                <>
                  <Motif full={false} />
                  <span className="sr-only">弧线与圆点的局部图</span>
                </>
              ) : n === 1 ? (
                <Motif full />
              ) : n === 6 ? (
                <p>
                  自绘器物
                  <br />
                  仅作演示
                </p>
              ) : (
                <span className="fold-blank" aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
        <div className="fold-walk">
          <button
            type="button"
            className="circle"
            aria-label="往前翻一面"
            disabled={left === 1}
            onClick={() => {
              adjust()
              setLeft(left - 1)
            }}
          >
            <ChevronLeft size={19} />
          </button>
          <span>
            第 {left}、{left + 1} 面
          </span>
          <button
            type="button"
            className="circle"
            aria-label="往后翻一面"
            disabled={left === 5}
            onClick={() => {
              adjust()
              setLeft(left + 1)
            }}
          >
            <ChevronRight size={19} />
          </button>
        </div>
      </div>
      <fieldset className="fold-adjust">
        <legend>把局部图放在哪一面？</legend>
        <div className="options">
          {slots.map((n) => (
            <button
              type="button"
              className="choice"
              key={n}
              aria-pressed={slot === n}
              onClick={() => {
                if (slot !== n) adjust()
                setSlot(n)
              }}
            >
              第 {n} 面
            </button>
          ))}
        </div>
      </fieldset>
      <Predict yes="图文同现" no="不能同看" submit={submit} />
    </>
  )
}

function TermsTest({ record, adjust }: ExerciseProps) {
  const [index, setIndex] = useState(0)
  const [initial, start] = useState<Payer>()
  const [final, end] = useState<Payer>()
  const term = terms[index]
  return (
    <>
      <div className="term-example">
        <div className="options" role="group" aria-label="选择店铺说明">
          {terms.map(({ name }, i) => (
            <button
              key={name}
              type="button"
              className="choice"
              aria-pressed={index === i}
              onClick={() => {
                if (index !== i) {
                  adjust()
                  setIndex(i)
                  start(undefined)
                  end(undefined)
                }
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <blockquote aria-live="polite">{term.text}</blockquote>
        <p>演示条款 · 只看非质量原因退货</p>
      </div>
      <div className="term-check">
        {(
          [
            ["谁先付？", initial, start],
            ["谁最终承担？", final, end],
          ] as const
        ).map(([q, current, choose]) => (
          <fieldset key={q}>
            <legend>{q}</legend>
            <div className="options">
              {payers.map((s) => (
                <button
                  type="button"
                  key={s}
                  aria-pressed={current === s}
                  onClick={() => {
                    if (current !== s) adjust()
                    choose(s)
                  }}
                  className="choice"
                >
                  {s}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <button
        type="button"
        className="btn primary term-verify"
        disabled={!initial || !final}
        onClick={() => {
          if (!initial || !final) return
          const { correct, reason } = classify(term, initial, final)
          record({
            correct,
            sample: term.name,
            tryNext:
              "换到" +
              terms[(index + 1) % terms.length].name +
              "，找一句说明谁先付的钱，再查有没有交代后续补偿。",
            input: term.name + " · 先付选" + initial + "，承担选" + final,
            result: term.initial + " / " + term.final,
            explain: reason,
          })
        }}
      >
        <Check size={16} />
        核对这条
      </button>
    </>
  )
}
