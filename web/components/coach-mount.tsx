"use client"
import dynamic from "next/dynamic"
import { usePortal } from "./portal"
import { Dialog } from "./common"

function Pending() {
  const { ask } = usePortal()
  return (
    <Dialog title="正在打开选题助手" onClose={() => ask(null)} wide>
      <div role="status" className="panel-body">
        正在整理作品目录…
      </div>
    </Dialog>
  )
}
const CoachPanel = dynamic(() => import("./coach-panel"), { ssr: false, loading: Pending })
export function CoachMount() {
  const { assistant } = usePortal()
  return assistant ? <CoachPanel /> : null
}
