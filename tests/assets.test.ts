import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import sharp from "sharp"
import { localCatalog } from "../web/lib/catalog"

test("36 件展品的大图和缩略图尺寸、来源、生成提示均与目录匹配", async () => {
  const records: Record<string, string> = JSON.parse(
    await readFile("docs/image-prompts.json", "utf8"),
  ).prompts
  const ids = new Set(localCatalog.works.map((w) => w.id))
  assert.deepEqual(new Set(Object.keys(records)), ids)
  for (const { id, feature } of localCatalog.works) {
    const prompt = records[id]
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
    for (const small of [false, true]) {
      const path = "web/public/covers/" + id + (small ? "-sm" : "") + ".webp"
      const { format, width, height, xmp } = await sharp(path).metadata()
      assert.equal(format, "webp", id)
      assert.equal(width, feature ? (small ? 1278 : 2172) : small ? 560 : 1100, id)
      assert.equal(height, feature ? (small ? 426 : 724) : small ? 420 : 825, id)
      assert.ok(xmp?.includes("OpenAI ImageGen"), path)
      assert.ok(xmp?.includes("<grad:prompt>" + prompt + "</grad:prompt>"), path)
    }
  }
})
test("中文题字、导出字体与对应开源许可证齐全", async () => {
  const asset = (file: string) => readFile("web/public/fonts/" + file)
  const web = await asset("exhibit.woff2")
  assert.equal(web.subarray(0, 4).toString(), "wOF2")
  assert.ok(web.length < 100_000)
  const print = await asset("discussion.ttf")
  assert.equal(print.readUInt32BE(0), 0x10000)
  for (const name of ["NotoSansSC", "MaShanZheng"]) {
    assert.match((await asset(name + "-OFL.txt")).toString(), /SIL OPEN FONT LICENSE/i)
  }
})
