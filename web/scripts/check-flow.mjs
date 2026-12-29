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
const outside = [], pdf = fs.readFileSync("public/sample-contract.pdf");
for (const [width, height] of [[320, 640], [390, 844], [884, 1104], [1440, 900]]) {
  let row = null, down = false, saves = 0; const docs = [], files = new Map(); const ctx = await b.newContext({ viewport: { width, height }, hasTouch: true, deviceScaleFactor: 2 }), p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  await ctx.route((u) => !u.href.startsWith(base), async (r) => {
    const q = r.request(), u = new URL(q.url()), json = (d, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(d) });
    if (q.method() === "OPTIONS") return json({});
    if (down) return r.abort();
    if (u.pathname.endsWith("/authorize")) { outside.push(u.searchParams.get("provider") + " → " + u.searchParams.get("redirect_to")); return r.fulfill({ status: 200, contentType: "text/html", body: "ok" }); }
    if (u.pathname.endsWith("/token")) return json({ access_token: token, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r", user });
    if (u.pathname.endsWith("/user")) return json(user);
    if (u.pathname.endsWith("/sign_profiles")) { if (q.method() === "GET") return json(row ? [row] : []); if (q.method() === "POST") row = [q.postDataJSON()].flat()[0]; if (q.method() === "DELETE") row = null; return r.fulfill({ status: 201, headers: { "access-control-allow-origin": "*" } }); }
    if (u.pathname.endsWith("/sign_templates")) return json([]);
    if (u.pathname.endsWith("/sign_docs")) {
      const id = u.searchParams.get("id")?.slice(3), i = docs.findIndex((d) => d.id === id), m = q.method();
      if (m === "GET") return json([...docs].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)).map((d) => ({ status: "draft", sign_signers: [], sign_events: [], ...d })));
      if (m === "POST") { const d = [q.postDataJSON()].flat()[0]; assert.ok(files.has(d.file_path) && d.file_path.startsWith(user.id + "/")); docs.push(d); return json([{ id: d.id }], 201); }
      if (m === "PATCH") { saves++; if (i < 0) return json([]); docs[i] = { ...docs[i], ...q.postDataJSON() }; return json([{ id }]); }
      if (m === "DELETE") { if (id) docs.splice(i, 1); else docs.length = 0; return json([{ id }]); }
    }
    if (u.pathname.endsWith("/functions/v1/sainham")) { const x = q.postDataJSON(); if (x.a === "send") return json({ ok: false, msg: "메일 보내기 설정이 아직 안 됐어요. 계약서는 저장돼 있어요" }); assert.equal(x.a, "erase"); docs.length = 0; files.clear(); return json({ ok: true }); }
    if (u.pathname.includes("/storage/v1/object")) {
      const path = decodeURIComponent(u.pathname.split("/sign-docs/")[1] ?? ""), m = q.method();
      if (u.pathname.includes("/list/")) return json([...files.keys()].map((n) => ({ name: n.split("/")[1], id: n })));
      if (m === "DELETE") { for (const x of q.postDataJSON().prefixes) files.delete(x); return json([]); }
      if (m === "POST") { files.set(path, 1); return json({ Key: "sign-docs/" + path, Id: "1" }); }
      return r.fulfill({ status: 200, contentType: "application/pdf", headers: { "access-control-allow-origin": "*" }, body: pdf });
    }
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
  // 보내기: 올리기, 서명자, 서명 칸, 확인
  const btn = (n) => p.getByRole("button", { name: n, exact: true }), pickPdf = (name, buffer) => p.setInputFiles("input[type=file]", { name, mimeType: "application/pdf", buffer });
  await p.locator('nav a[href="/send"]').click(); await btn("다음: 서명자").click(); await p.getByText("계약서 PDF를 올려 주세요").waitFor(); await shot("send0", true); await wide("send0");
  await pickPdf("계약서.hwp", Buffer.from("not a pdf")); await p.getByText("PDF 파일이 아니에요").waitFor();
  await pickPdf("망가진.pdf", Buffer.from("%PDF-1.7 broken")); await p.getByText("파일이 손상되어").waitFor();
  await pickPdf("큰 파일.pdf", Buffer.alloc(21 * 1024 * 1024)); await p.getByText("20MB까지 올릴 수 있어요").waitFor();
  await p.getByRole("button", { name: "예시 계약서로 해 보기" }).click(); await p.getByText("3쪽, ").waitFor(); assert.equal(await p.inputValue("#ti"), "홈페이지 유지보수 계약서 (예시)");
  down = true; await btn("다음: 서명자").click(); await p.getByText("저장하지 못했어요").first().waitFor(); assert.equal(docs.length, 0); down = false; await p.waitForTimeout(2700);
  await btn("다음: 서명자").click(); await p.waitForURL("**/send?id=*"); await p.getByRole("heading", { name: "누가 서명하나요?" }).waitFor(); assert.equal(docs.length, 1); assert.equal(files.size, 1);
  await btn("다음: 서명 칸").click(); await p.getByText("이름을 적어 주세요").waitFor(); await p.waitForFunction(() => document.activeElement.id === "n1", null, { timeout: 3000 }); await shot("send1", true); await wide("send1");
  await p.fill("#n1", "김도윤"); await p.fill("#o1", "한빛디자인"); await p.fill("#e1", "kim@han"); await btn("다음: 서명 칸").click(); await p.getByText("메일 주소를 다시 확인해 주세요").waitFor(); await p.fill("#e1", "kim@hanbit.kr");
  await p.waitForTimeout(1700); assert.equal(docs[0].signers[1].email, "kim@hanbit.kr", "알아서 저장"); await p.reload(); await p.getByRole("heading", { name: "어디에 서명하나요?" }).waitFor();
  await p.waitForFunction(() => document.querySelector(".pg canvas")?.style.opacity === "1"); await btn("다음: 확인").click(); await p.getByText("님의 서명 칸이 없어요").waitFor();
  // 두 사람 이름이 같아도 구별되고, 한 사람 칸을 놓으면 다음 사람으로 넘어가고, 칸의 주인을 바꿀 수 있다
  const bar = p.locator(".fbar select"), P0 = p.locator(".pg"), tap = async (x, y) => { const r = await P0.boundingBox(); await P0.click({ position: { x: r.width * x, y: r.height * y } }); }; await tap(0.3, 0.15); await p.getByText("이제 김도윤 님의 서명 자리를").waitFor(); assert.equal(await bar.evaluate((x) => x.selectedIndex), 1); await tap(0.7, 0.15); assert.equal(await p.locator(".fd").allTextContents().then((x) => x.join()), "1 서명,2 서명");
  await bar.selectOption({ index: 0 }); assert.equal(await p.locator(".fd").allTextContents().then((x) => x.join()), "1 서명,1 서명"); await btn("다음: 확인").click(); await p.getByText("김도윤 님의 서명 칸이 없어요").waitFor(); await p.waitForFunction(() => document.querySelector(".fbar select").selectedIndex === 1); await shot("send2err", true); await wide("send2err");
  for (let i = 0; i < 2; i++) { await p.locator(".fd").first().focus(); await p.keyboard.press("Delete"); } await p.waitForTimeout(2700);
  await btn("서명 자리 자동으로 놓기").click(); await p.getByText("서명 자리를 찾아 놓았어요").waitFor(); assert.equal(await p.locator(".fd").count(), 2); await p.waitForFunction(() => document.querySelector(".pg canvas")?.style.opacity === "1"); await shot("send2", true); await wide("send2");
  // 날짜 칸을 눌러 놓고, 손가락으로 끌고, 키우고, 지운다
  await p.locator(".chip.who").nth(1).click(); await btn("날짜").click(); const pg = p.locator(".pg"); await pg.scrollIntoViewIfNeeded(); let bx = await pg.boundingBox(); await pg.click({ position: { x: bx.width * 0.3, y: bx.height * 0.12 } }); assert.equal(await p.locator(".fd").count(), 3);
  const fd = p.locator(".fd").nth(2); let q0 = await fd.boundingBox(); await touch("touchStart", [[q0.x + 10, q0.y + 8]]); for (let i = 1; i <= 8; i++) await touch("touchMove", [[q0.x + 10 + i * 5, q0.y + 8 + i * 4]]); await touch("touchEnd", []); await p.waitForTimeout(80);
  let q1 = await fd.boundingBox(); assert.ok(Math.abs(q1.x - q0.x - 40) < 2 && Math.abs(q1.y - q0.y - 32) < 2, `${width} 끌기 ${q1.x - q0.x}, ${q1.y - q0.y}`); assert.equal(await p.locator(".fd").count(), 3, "끌고 나서 새 칸이 생기지 않는다");
  await btn("크게").click(); assert.ok((await fd.boundingBox()).width > q1.width * 1.1); await shot("send2b", true); await fd.focus(); await p.keyboard.press("ArrowRight"); await p.keyboard.press("Delete"); assert.equal(await p.locator(".fd").count(), 2);
  await p.getByLabel("쪽 고르기").selectOption("0"); assert.equal(await p.locator(".fd").count(), 0); await btn("다음: 확인").click(); await p.getByRole("heading", { name: "이대로 맞나요?" }).waitFor(); await btn("14일").click(); await shot("send3", true); await wide("send3");
  await btn("서명 요청 보내기").click(); await p.getByText("메일 보내기 설정이 아직 안 됐어요").waitFor(); await p.waitForTimeout(300); await p.locator('nav a[href="/docs"]').click(); await p.locator(".list .doc").first().click(); await p.waitForURL("**/docs?id=*"); await p.getByRole("link", { name: "이어서 작성하기" }).waitFor(); assert.equal(docs[0].days, 14); assert.equal(docs[0].fields.length, 2); assert.equal(docs.length, 1); await p.waitForTimeout(2700); await shot("draft", true); await wide("draft");
  // 이어서 열고, 파일을 바꾸면 예전 파일이 지워진다
  await p.getByRole("link", { name: "이어서 작성하기" }).click(); await p.getByRole("heading", { name: "이대로 맞나요?" }).waitFor(); for (let i = 0; i < 3; i++) await p.getByRole("button", { name: "이전 단계" }).click(); const was = docs[0].file_path; await pickPdf("고친 계약서.pdf", pdf); await p.getByText("고친 계약서.pdf").waitFor(); await btn("다음: 서명자").click(); await p.getByRole("heading", { name: "누가 서명하나요?" }).waitFor(); await p.waitForTimeout(150);
  assert.notEqual(docs[0].file_path, was); assert.deepEqual([...files.keys()], [docs[0].file_path]); assert.equal(docs[0].fields.length, 2);
  // 메뉴로 다시 들어가면 새 계약서
  await p.locator('nav a[href="/send"]').click(); await p.getByRole("button", { name: /계약서 PDF 올리기/ }).waitFor(); assert.equal(await p.inputValue("#ti"), "");
  await p.locator('nav a[href="/"]').click(); await p.getByText("작성 중인 계약서").waitFor(); await p.waitForTimeout(2700); await shot("home-draft", true); await wide("home-draft");
  await p.locator(".doc").first().click(); await p.locator('a[href^="/send?id="]').waitFor(); await btn("지우기").click(); await p.locator("dialog .btn.red").click(); await p.getByText("계약서를 지웠어요").waitFor(); assert.equal(docs.length, 0); assert.equal(files.size, 0);
  await p.locator('nav a[href="/my"]').click(); await p.locator(".sigbox img").waitFor(); docs.push({ id: "x" }); files.set(user.id + "/x.pdf", 1);
  down = true; await p.fill("#co", "다른 회사"); await p.getByRole("button", { name: "저장", exact: true }).click(); await p.getByText("저장하지 못했어요").waitFor(); assert.equal(row.company, "주식회사 다온"); assert.equal(await p.inputValue("#co"), "다른 회사", "적던 글이 남아야 한다"); down = false;
  await p.getByRole("button", { name: "저장한 내용 지우기" }).click(); await p.getByRole("button", { name: "지우기", exact: true }).click(); await p.getByText("저장한 내용을 지웠어요").waitFor(); assert.equal(row, null); assert.equal(docs.length, 0); assert.equal(files.size, 0);
  await p.getByRole("button", { name: "로그아웃" }).click(); await p.getByText("로그인하면 할 수 있어요").waitFor();
  assert.deepEqual(errs, []); console.log(width, "통과"); await ctx.close();
}
console.log([...new Set(outside)].join("\n")); await b.close();
