import test from "node:test"
import assert from "node:assert/strict"
import { checkLink } from "../scripts/link-check"
test("只检查登记的公开 HTTPS 地址，跳转与拒绝访问进入人工复核", async () => {
  let n = 0
  const call = async () => {
    n++
    return new Response(null, { status: 200 })
  }
  assert.equal((await checkLink("https://localhost/sample", call)).state, "blocked")
  assert.equal((await checkLink("http://github.com/owner/repo", call)).state, "blocked")
  assert.equal(n, 0)
  assert.equal((await checkLink("https://github.com/owner/repo", call)).state, "reachable")
  const blocked = async () =>
    new Response("<html><title>Security Verification</title></html>", {
      status: 200,
      headers: { "Content-Type": "text/html" },
    })
  assert.equal((await checkLink("https://github.com/owner/repo", blocked)).state, "review")
  assert.equal(
    (await checkLink("https://essay.utwente.nl/a.pdf", async () => new Response("not a pdf")))
      .state,
    "review",
  )
  for (const status of [301, 403, 429, 404, 500]) {
    const item = await checkLink(
      "https://github.com/owner/repo",
      async () => new Response(null, { status }),
    )
    assert.equal(item.state, "review")
  }
})
