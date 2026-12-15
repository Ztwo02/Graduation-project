import Link from "next/link"
import { Empty } from "@/components/common"
export default function NotFound() {
  return (
    <Empty title="这个页面暂时无法查看">
      <p>链接可能已失效，或者作品正在重新核对。</p>
      <Link href="/" className="btn primary">
        返回作品展
      </Link>
    </Empty>
  )
}
