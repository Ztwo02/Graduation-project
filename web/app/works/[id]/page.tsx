import { notFound } from "next/navigation"
import { getCatalog } from "@/lib/catalog"
import { WorkDetail } from "@/components/reading"
type Props = { params: Promise<{ id: string }> }
export async function generateMetadata({ params }: Props) {
  const { id } = await params
  const work = (await getCatalog()).works.find((w) => w.id === id)
  return { title: work?.title ?? "作品暂未开放" }
}
export default async function Page({ params }: Props) {
  const { id } = await params
  if (!(await getCatalog()).works.some((w) => w.id === id)) notFound()
  return <WorkDetail id={id} />
}
