/** Original images are private inputs. The served WebPs and their prompts are versioned. */
import sharp from "sharp"
import { readFile, mkdir } from "node:fs/promises"

const read = async (file) => JSON.parse(await readFile(file, "utf8"))
const { prompts } = await read("docs/image-prompts.json")
const inputs = await read(".local/inputs.json")
const works = await read("content/works.json")
await mkdir("web/public/covers", { recursive: true })
const selected = new Set(process.argv.slice(2))
for (const id of selected) {
  if (!works.some((work) => work.id === id)) throw Error("未知的作品编号 " + id)
}
for (const { id, feature } of works) {
  if (selected.size && !selected.has(id)) continue
  const prompt = prompts[id]
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
  const xmp = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:grad="https://example.org/grad-compass/"><dc:description><rdf:Alt><rdf:li xml:lang="x-default">${prompt}</rdf:li></rdf:Alt></dc:description><dc:source>OpenAI ImageGen</dc:source><grad:prompt>${prompt}</grad:prompt></rdf:Description></rdf:RDF></x:xmpmeta>`
  const image = sharp(inputs[id])
  const { width, height } = await image.metadata()
  const sizes = feature
    ? [
        ["", 2172, 89],
        ["-sm", 1278, 83],
      ]
    : [
        ["", 1100, 85],
        ["-sm", 560, 82],
      ]
  for (const [suffix, w, quality] of sizes) {
    const info = await image
      .clone()
      .resize({
        width: w,
        height: feature ? w / 3 : (w * 3) / 4,
        fit: "cover",
        withoutEnlargement: true,
      })
      .withXmp(xmp)
      .webp({ quality, effort: 5 })
      .toFile("web/public/covers/" + id + suffix + ".webp")
    console.log(id + suffix, width, height, Math.round(info.size / 1024) + " KB")
  }
}
