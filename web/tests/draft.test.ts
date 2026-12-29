import test from "node:test";
import assert from "node:assert/strict";
import { autoPlace, blank, dropPerson, gaps, label, mailOk, makeField, moveTo, person, resize, resume, toDoc, toSent, type Draft, type Row } from "../lib/draft.ts";
import { badge, find } from "../lib/doc.ts";
const base = (): Draft => { const d = blank({ name: "박서윤", org: "다온", email: "me@daon.kr" }); return { ...d, title: "계약서", pages: 3, signers: [d.signers[0], { ...d.signers[1], name: "김도윤", email: "kim@han.kr" }] }; };
test("빠진 것 찾기", () => {
  const d = base();
  assert.deepEqual(Object.keys(gaps({ ...d, pages: 0, title: " " }, 0)), ["file", "ti"]); assert.deepEqual(gaps(d, 1), {});
  assert.ok(gaps({ ...d, signers: [d.signers[0], { ...d.signers[1], email: " ME@daon.kr" }] }, 1).e1.includes("같아요"));
  assert.ok(gaps({ ...d, cc: "abc" }, 1).cc); assert.equal(gaps(d, 2).fields, "박서윤(나), 김도윤 님의 서명 칸이 없어요. 하나 이상 놓아 주세요.");
  assert.equal(resume(d), 2); assert.equal(resume({ ...d, signers: [d.signers[0], person()] }), 1);
});
test("이름이 같은 두 사람", () => { const d = base(), s = d.signers.map((x) => ({ ...x, name: "정지현" })), f = makeField(s[0].key, "sign", 0, 50, 50, 1.414); assert.deepEqual(s.map((x) => label(s, x)), ["정지현(나)", "정지현(2번)"]); assert.equal(gaps({ ...d, signers: s, fields: [f, f] }, 2).fields, "정지현(2번) 님의 서명 칸이 없어요. 하나 이상 놓아 주세요."); });
test("메일 주소", () => { for (const m of ["a@b.kr", " kim.d+1@sub.han.co.kr "]) assert.ok(mailOk(m), m); for (const m of ["a@b", "a b@c.kr", "a@b.kr,c@d.kr", "@b.kr", "a@b.k"]) assert.ok(!mailOk(m), m); });
test("칸은 쪽 밖으로 나가지 않는다", () => {
  const f = makeField("a", "sign", 0, 99, 99.9, 1.414); assert.ok(f.x + f.w <= 100.01 && f.y + f.h <= 100.01);
  assert.deepEqual([moveTo(f, -5, 300).x, moveTo(f, -5, 300).y + f.h], [0, 100]);
  const wide = makeField("a", "sign", 0, 50, 50, 0.707); assert.ok(Math.abs(wide.h / f.h - 2) < 0.01, "누운 쪽에서도 같은 모양");
  let s = makeField("a", "sign", 0, 50, 50, 1.414); const c = s.x + s.w / 2; s = resize(s, 1.2); assert.ok(Math.abs(s.x + s.w / 2 - c) < 0.02); for (let i = 0; i < 20; i++) s = resize(s, 1.2); assert.equal(s.w, 52);
});
test("서명 자리 자동으로 놓기", () => {
  const d = base(), [a, b] = d.signers.map((x) => x.key), r = () => 1.414;
  const two = autoPlace(d.signers, [], [{ p: 0, x: 50, y: 10 }, { p: 2, x: 60, y: 40 }, { p: 2, x: 60, y: 60 }], 3, r);
  assert.equal(two.found, 2); assert.deepEqual(two.fields.map((f) => [f.s, f.p]), [[a, 2], [b, 2]]); assert.ok(two.fields[0].y < two.fields[1].y);
  const none = autoPlace(d.signers, [], [], 3, r); assert.equal(none.found, 0); assert.equal(none.fields.length, 4); assert.ok(none.fields.every((f) => f.p === 2));
  const kept = makeField(a, "sign", 2, 60, 40, 1.414), rest = autoPlace(d.signers, [kept], [{ p: 2, x: 60, y: 40 }, { p: 2, x: 60, y: 60 }], 3, r);
  assert.equal(rest.fields[0], kept); assert.equal(rest.fields.length, 2); assert.equal(rest.fields[1].s, b); assert.ok(rest.fields[1].y > 50);
  assert.equal(autoPlace(d.signers, two.fields, [], 3, r).added, 0);
});
test("사람을 빼면 그 사람 칸만 빠진다", () => { const d = base(), [a, b] = d.signers.map((x) => x.key), e = dropPerson({ ...d, fields: [makeField(a, "sign", 0, 1, 1, 1), makeField(b, "sign", 0, 1, 1, 1)] }, b); assert.deepEqual([e.signers.length, e.fields.map((f) => f.s)], [1, [a]]); });
test("목록에서는 작성 중으로 보인다", () => { const x = toDoc(base()); assert.equal(badge(x).text, "작성 중"); assert.equal(x.note, "서명 칸을 놓을 차례예요"); assert.equal(find([x], "draft", "김도윤").length, 1); assert.equal(find([x], "going", "").length, 0); });
test("보낸 문서 모양", () => {
  const row = { ...base(), status: "going", from_name: "박서윤", due_at: "2026-12-31T14:59:59Z", ended_at: null, why: "", sign_signers: [{ id: "b", no: 2, me: false, name: "김도윤", org: "", email: "k@k.kr", step: "wait", step_at: null, mail_ok: null }, { id: "a", no: 1, me: true, name: "박서윤", org: "다온", email: "", step: "sent", step_at: null, mail_ok: null }], sign_events: [{ id: 2, at: "2026-12-29T00:00:01Z", what: "열람", who: "박서윤", more: "로그인 확인", ip_head: "1.2.*.*" }, { id: 1, at: "2026-12-29T00:00:00Z", what: "보냄", who: "박서윤", more: "", ip_head: "" }] } as Row;
  const d = toSent(row, new Date("2026-12-30T00:00:00Z")); assert.deepEqual(d.signers.map((x) => x.id), ["a", "b"]); assert.deepEqual(d.log.map((x) => [x.what, x.more]), [["보냄", undefined], ["열람", "로그인 확인, IP 1.2.*.*"]]); assert.equal(badge(d, new Date("2026-12-30T00:00:00Z")).text, "만료 임박");
  const late = toSent(row, new Date("2026-12-31T15:00:00Z")); assert.equal(late.status, "expired"); assert.equal(late.log.at(-1)!.what, "만료");
});

test("서식: 이름과 메일은 담지 않고, 다시 쓸 때 칸의 주인이 이어진다", async () => {
  const { rolesOf, fromTpl, unsigned: un, person: pr, blank: bl, resume: re } = await import("../lib/draft.ts"), me = { name: "나", org: "우리", email: "me@a.kr" }, d = bl(me), a = d.signers[1]; a.name = "김도윤"; a.email = "k@b.kr";
  const roles = rolesOf(d.signers); assert.deepEqual(roles.map((r) => r.role), ["나", "상대"]); assert.ok(!JSON.stringify(roles).includes("김도윤") && !JSON.stringify(roles).includes("k@b.kr")); assert.deepEqual(rolesOf([...d.signers, pr()]).map((r) => r.role), ["나", "상대 1", "상대 2"]);
  const x = fromTpl({ ...d, title: "용역", pages: 1, roles, fields: d.signers.map((s) => makeField(s.key, "sign", 0, 50, 50, 1.4)), used: 0, used_at: null }, me); assert.notEqual(x.id, d.id); assert.equal(x.signers[0].name, "나"); assert.equal(x.signers[1].name, ""); assert.equal(x.signers[1].role, "상대"); assert.deepEqual(un(x.signers, x.fields), []); assert.equal(re(x), 1);
});
