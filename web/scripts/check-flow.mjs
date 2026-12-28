// 로그인부터 저장, 지우기, 로그아웃까지 눌러 본다. 실제 서버 대신 가짜 응답을 쓴다.
// 사용: npm run build && npx next start  →  npm run check:flow
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.argv[2] || "http://localhost:3000"; fs.mkdirSync("layout-check", { recursive: true });
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "sender@example.com", app_metadata: { provider: "kakao" }, user_metadata: { name: "시험 사용자" }, created_at: "2026-12-29T00:00:00Z" };
const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 3600;
const token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: user.id, exp, role: "authenticated" })}.x`;
const outside = [];
for (const [width, height] of [[320, 640], [390, 844], [884, 1104], [1440, 900]]) {
  let row = null, down = false; const ctx = await b.newContext({ viewport: { width, height }, hasTouch: true, deviceScaleFactor: 2 }), p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  await ctx.route((u) => !u.href.startsWith(base), async (r) => {
    const q = r.request(), u = new URL(q.url()), json = (d, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(d) });
    if (q.method() === "OPTIONS") return json({});
    if (down) return r.abort();
    if (u.pathname.endsWith("/authorize")) { outside.push(u.searchParams.get("provider") + " → " + u.searchParams.get("redirect_to")); return r.fulfill({ status: 200, contentType: "text/html", body: "ok" }); }
    if (u.pathname.endsWith("/token")) return json({ access_token: token, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r", user });
    if (u.pathname.endsWith("/user")) return json(user);
    if (u.pathname.endsWith("/sign_profiles")) { if (q.method() === "GET") return json(row ? [row] : []); if (q.method() === "POST") row = [q.postDataJSON()].flat()[0]; if (q.method() === "DELETE") row = null; return r.fulfill({ status: 201, headers: { "access-control-allow-origin": "*" } }); }
    return json({});
  });
  const shot = (n, fullPage = false) => p.screenshot({ path: `layout-check/flow-${width}-${n}.png`, fullPage }), wide = async (n) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} ${n} 가로 넘침`);
  // 예시 둘러보기
  await p.goto(base + "/"); await p.getByText("둘러보기용 예시").waitFor(); await shot("home-out", true); await wide("home");
  await p.locator(".week .has").nth(1).click(); await p.locator('nav a[href="/docs"]').click(); await p.waitForURL("**/docs");
  await p.locator(".list .doc").nth(1).click(); await p.waitForURL("**/docs?id=2"); await p.getByRole("heading", { name: "비밀유지계약서 (오름랩)", level: 1 }).waitFor();
  await p.getByRole("button", { name: "감사 기록" }).click(); await p.locator("dialog[open]").waitFor(); await shot("log"); await p.getByRole("button", { name: "닫기" }).click(); await p.locator("dialog").waitFor({ state: "detached" });
  await p.goBack(); await p.waitForURL((u) => !u.search); await p.fill("input[type=search]", "없는 이름"); await p.getByText("찾는 문서가 없어요").waitFor(); await p.fill("input[type=search]", "");
  await p.getByRole("button", { name: /거절/ }).click(); assert.equal(await p.locator(".list .doc").count(), 2);
  // 로그인 버튼 세 개
  for (const n of ["카카오", "네이버", "Google"]) { await p.goto(base + "/login"); await p.getByRole("button", { name: n }).click(); await p.waitForURL((u) => !u.href.startsWith(base)); }
  await p.goto(base + "/login?error=access_denied"); await p.getByText("로그인을 취소했어요").waitFor();
  // 로그인한 상태
  await p.evaluate(([t, u, e]) => localStorage.setItem("sainham.auth", JSON.stringify({ access_token: t, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: e, user: u })), [token, user, exp]);
  await p.goto(base + "/login"); await p.getByText("보낼 준비", { exact: true }).waitFor(); await p.waitForURL(base + "/"); await shot("home-in", true); await wide("home-in");
  await p.locator('nav a[href="/my"]').click(); await p.waitForFunction(() => document.querySelector("#nm")?.value === "시험 사용자");
  await p.getByRole("button", { name: "저장", exact: true }).isDisabled(); await p.fill("#co", "주식회사 다온"); await p.getByRole("button", { name: "저장", exact: true }).click(); await p.getByText("저장했어요").waitFor(); assert.equal(row.company, "주식회사 다온"); assert.equal(row.owner, user.id);
  await p.getByRole("button", { name: "서명 만들기" }).click(); assert.ok(await p.getByRole("button", { name: "이 서명으로 저장" }).isDisabled());
  // 손가락(터치)으로 떨면서 빠르게 쓰는 흉내. 획 두 개, 두 번째 획 중간에 손바닥이 닿는다
  const c = await p.locator("canvas").boundingBox(), cdp = await ctx.newCDPSession(p), shake = (i) => ((i * 7919) % 5) - 2;
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), k = Math.min(1, c.width / 330);
  const one = (t) => [c.x + (30 + t * 240) * k, c.y + 110 - Math.sin(t * 19) * 62 * (1 - t * 0.6)], two = (t) => [c.x + (60 + t * 230) * k, c.y + 172 - Math.sin(t * 3) * 14], palm = [c.x + c.width - 14, c.y + 200];
  for (const [f, n] of [[one, 46], [two, 16]]) for (let i = 0; i <= n; i++) { const [x, y] = f(i / n), q = [x + shake(i) * 0.7, y + shake(i + 3) * 0.7]; await touch(i ? "touchMove" : "touchStart", f === two && i > 6 ? [q, palm] : [q]); if (i === n) await touch("touchEnd", []); }
  await p.waitForTimeout(80); await shot("pad");
  await p.getByRole("button", { name: "이 서명으로 저장" }).click(); await p.getByText("서명을 저장했어요").waitFor(); assert.match(row.signature, /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/); assert.ok(row.signature.length < 200000, `서명 크기 ${row.signature.length}`);
  await p.reload(); await p.locator(".sigbox img").waitFor(); assert.equal(await p.inputValue("#co"), "주식회사 다온"); await shot("my", true); await wide("my");
  await p.getByRole("button", { name: "다시 만들기" }).click(); await p.getByRole("button", { name: "이름 글씨로 하기" }).click(); await shot("typed"); await p.getByRole("button", { name: "닫기" }).click();
  down = true; await p.fill("#co", "다른 회사"); await p.getByRole("button", { name: "저장", exact: true }).click(); await p.getByText("저장하지 못했어요").waitFor(); assert.equal(row.company, "주식회사 다온"); assert.equal(await p.inputValue("#co"), "다른 회사", "적던 글이 남아야 한다"); down = false;
  await p.getByRole("button", { name: "저장한 내용 지우기" }).click(); await p.getByRole("button", { name: "지우기", exact: true }).click(); await p.getByText("저장한 내용을 지웠어요").waitFor(); assert.equal(row, null);
  await p.getByRole("button", { name: "로그아웃" }).click(); await p.getByText("로그인하면 할 수 있어요").waitFor();
  assert.deepEqual(errs, []); console.log(width, "통과"); await ctx.close();
}
console.log([...new Set(outside)].join("\n")); await b.close();
