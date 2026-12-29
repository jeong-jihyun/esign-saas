import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { createHash } from "node:crypto";
import { degrees, PDFDocument } from "pdf-lib"; import { makeFinal, place, type Job } from "../lib/seal.ts"; import { makeField } from "../lib/draft.ts";
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex"), dir = "node_modules/pretendard/dist/public/static/alternative/Pretendard-", fonts = { regular: fs.readFileSync(dir + "Regular.ttf"), bold: fs.readFileSync(dir + "Bold.ttf") };
export const png = "data:image/png;base64," + fs.readFileSync("tests/sign.png").toString("base64");
const job = (fields: Job["fields"]): Job => ({ title: "홈페이지 유지보수 계약서", id: "278e88ef-4943-43f8-9c01-b4d671f8e130", from: "비욘드에프 정지현", sent: "2026-12-29T00:00:00Z", done: "2026-12-29T01:02:03Z", hash: "a".repeat(64), order: "seq", signers: [{ key: "a", name: "정지현", org: "비욘드에프", mail: "", me: true, at: "2026-12-29T00:10:00Z", ip: "203.0.*.*", sign: png }, { key: "b", name: "김도윤", org: "한빛디자인", mail: "dy***@hanbit.kr", me: false, at: "2026-12-29T15:30:00Z", ip: "2001:db8:*", sign: png }], fields, events: Array.from({ length: 45 }, (_, i) => ({ at: "2026-12-29T00:00:00Z", what: i % 2 ? "열람" : "다시 알림", who: "김도윤", more: i % 7 ? "" : "메일 코드, 전자서명 동의. 아주긴이유가띄어쓰기없이계속이어지는경우에도줄이나뉘어야한다는것을확인하는글", ip: "203.0.*.*" })) });
test("고정 문구의 글자가 글꼴에 모두 들어간다", () => { const s = fs.readFileSync("lib/seal.ts", "utf8"), fixed = s.match(/const FIXED = "([^"]+)"/)![1], used = [...s.slice(s.indexOf("async function audit")).replace(/\/\*\*.*?\*\//g, "").matchAll(/[가-힣]/g)].map((m) => m[0]); assert.deepEqual([...new Set(used.filter((c) => !fixed.includes(c)))], []); });
test("완료본: 네 방향으로 돌린 쪽, 지문, 감사 기록", async () => {
  const d = await PDFDocument.load(fs.readFileSync("public/sample-contract.pdf")), src = await PDFDocument.create(); for (const r of [0, 90, 180, 270]) { const [p] = await src.copyPages(d, [2]); p.setRotation(degrees(r)); if (r === 90) p.setCropBox(40, 60, 500, 700); src.addPage(p); }
  const file = await src.save(), ratio = (i: number) => { const p = src.getPage(i), c = p.getCropBox(); return i % 2 ? c.width / c.height : c.height / c.width; };
  const fields = [0, 1, 2, 3].flatMap((p) => [makeField("a", "sign", p, 30, 20, ratio(p)), makeField("b", "sign", p, 70, 20, ratio(p)), makeField("b", "date", p, 70, 35, ratio(p)), makeField("b", "name", p, 30, 35, ratio(p)), makeField("a", "check", p, 50, 50, ratio(p))]);
  const x = await makeFinal(file, job(fields), fonts, sha), y = await PDFDocument.load(x.bytes);
  assert.equal(x.final, sha(x.bytes)); assert.notEqual(x.body, x.final); assert.ok(y.getPageCount() > 5, "기록이 길면 쪽이 늘어난다"); assert.ok(x.bytes.length < 600000, `크기 ${x.bytes.length}`);
  const b = place(src.getPage(0), { x: 0, y: 0, w: 100, h: 100 }), p0 = b.at(0, 0); assert.ok(Math.abs(p0.x) < 0.01 && Math.abs(p0.y) < 0.01);
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, x.bytes);
});
