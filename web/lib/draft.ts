/** 보내기 규칙. 화면과 떼어 두어 npm test로 확인한다. */
import type { Doc, Signer } from "./doc.ts";
export type Person = { key: string; me: boolean; name: string; org: string; email: string; role?: string };
export type Kind = "sign" | "date" | "name" | "check";
/** 자리와 크기는 쪽의 너비와 높이에 대한 %. s는 Person.key, p는 0부터 */
export type Field = { id: string; s: string; t: Kind; p: number; x: number; y: number; w: number; h: number };
export type Draft = { id: string; title: string; file_name: string; file_path: string; file_size: number; file_hash: string; pages: number; ord: "seq" | "all"; cc: string; days: number; message: string; remind: boolean; signers: Person[]; fields: Field[]; updated_at: string };
export const MAX = { size: 20 * 1024 * 1024, pages: 100, people: 4, fields: 200 };
export const COLORS = ["#1454A8", "#0B8063", "#B4501A", "#7A3E9D"];
/** 칸 이름과 A4 기준 크기(너비 %, 너비에 대한 높이 비율) */
export const KINDS: Record<Kind, { name: string; w: number; r: number }> = { sign: { name: "서명", w: 26, r: 0.35 }, date: { name: "날짜", w: 20, r: 0.28 }, name: { name: "이름", w: 18, r: 0.31 }, check: { name: "체크", w: 5, r: 1 } };
export const DAYS = [3, 7, 14, 30];
export const newId = () => crypto.randomUUID();
export const person = (x: Partial<Person> = {}): Person => ({ key: newId().slice(0, 8), me: false, name: "", org: "", email: "", ...x });
export const blank = (me: { name: string; org: string; email: string }): Draft => ({ id: newId(), title: "", file_name: "", file_path: "", file_size: 0, file_hash: "", pages: 0, ord: "seq", cc: "", days: 7, message: "안녕하세요. 계약서를 보내드립니다. 내용을 확인하신 뒤 서명 부탁드립니다.", remind: true, signers: [person({ me: true, ...me }), person()], fields: [], updated_at: "" });

const clamp = (v: number, max: number) => Math.round(Math.max(0, Math.min(max, v)) * 100) / 100;
/** ratio = 쪽 높이 ÷ 너비. 가로로 누운 쪽에서도 칸 모양이 같다. cx, cy는 칸의 가운데 */
export function makeField(s: string, t: Kind, p: number, cx: number, cy: number, ratio: number, scale = 1): Field {
  const w = Math.round(KINDS[t].w * scale * 100) / 100, h = Math.round(w * KINDS[t].r / ratio * 100) / 100;
  return { id: newId().slice(0, 8), s, t, p, w, h, x: clamp(cx - w / 2, 100 - w), y: clamp(cy - h / 2, 100 - h) };
}
export const moveTo = (f: Field, x: number, y: number): Field => ({ ...f, x: clamp(x, 100 - f.w), y: clamp(y, 100 - f.h) });
/** 가운데를 그대로 두고 키우거나 줄인다. 원래 크기의 0.4~2배 */
export function resize(f: Field, by: number): Field {
  const base = KINDS[f.t].w, w = Math.max(base * 0.4, Math.min(base * 2, 100, f.w * by)), h = f.h * w / f.w;
  return moveTo({ ...f, w: Math.round(w * 100) / 100, h: Math.round(h * 100) / 100 }, f.x + (f.w - w) / 2, f.y + (f.h - h) / 2);
}
export type Spot = { p: number; x: number; y: number };
/** 서명 칸이 없는 사람에게만 자리를 잡아 준다. 계약서에서 찾은 (인), (서명) 자리를 뒤에서부터 사람 수만큼 쓰고, 모자라면 마지막 쪽 아래에 놓는다. */
export function autoPlace(people: Person[], fields: Field[], spots: Spot[], pages: number, ratio: (p: number) => number): { fields: Field[]; found: number; added: number } {
  const taken = (s: Spot) => fields.some((f) => f.t === "sign" && f.p === s.p && s.x >= f.x && s.x <= f.x + f.w && s.y >= f.y && s.y <= f.y + f.h);
  const need = unsigned(people, fields), free = spots.filter((s) => !taken(s)).slice(-need.length || spots.length), out = [...fields]; let found = 0;
  need.forEach((x, i) => {
    const s = free[i];
    if (s) { found++; out.push(makeField(x.key, "sign", s.p, s.x, s.y, ratio(s.p), 0.75)); return; }
    const p = pages - 1, y = 95 - (need.length - i) * 9; out.push(makeField(x.key, "sign", p, 55, y, ratio(p)), makeField(x.key, "date", p, 82, y, ratio(p)));
  });
  return { fields: out, found, added: need.length };
}
export const mailOk = (s: string) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>.]{2,}$/.test(s.trim()) && s.trim().length <= 200;
/** 이름이 같은 사람도 구별되게 부른다: 정지현(나), 정지현(2번) */
export const label = (all: Person[], x: Person) => { const n = x.name.trim() || "이름 없음"; return x.me ? `${n}(나)` : all.some((y) => y !== x && y.name.trim() === x.name.trim()) ? `${n}(${all.indexOf(x) + 1}번)` : n; };
/** 서명 칸이 아직 없는 사람 */
export const unsigned = (people: Person[], fields: Field[]) => people.filter((x) => !fields.some((f) => f.s === x.key && f.t === "sign"));
/** 단계별로 빠진 것. 열쇠는 입력칸 id */
export function gaps(d: Draft, step: number): Record<string, string> {
  const e: Record<string, string> = {};
  if (step === 0) { if (!d.pages) e.file = "계약서 PDF를 올려 주세요"; if (!d.title.trim()) e.ti = "문서 이름을 적어 주세요"; }
  if (step === 1) {
    const seen = new Set<string>();
    d.signers.forEach((x, i) => {
      if (!x.name.trim()) e["n" + i] = x.me ? "마이에서 이름을 먼저 적어 주세요" : "이름을 적어 주세요";
      const m = x.email.trim().toLowerCase();
      if (!x.me) { if (!mailOk(m)) e["e" + i] = m ? "메일 주소를 다시 확인해 주세요" : "서명 링크를 받을 메일을 적어 주세요"; else if (seen.has(m)) e["e" + i] = "다른 서명자와 메일이 같아요. 사람마다 다른 메일을 적어 주세요"; }
      if (m) seen.add(m);
    });
    d.signers.forEach((x, i) => { if (x.me && x.email.trim() && !mailOk(x.email)) e["e" + i] = "메일 주소를 다시 확인해 주세요"; });
    if (d.cc.trim() && !mailOk(d.cc)) e.cc = "메일 주소를 다시 확인해 주세요";
  }
  if (step === 2) { const no = unsigned(d.signers, d.fields); if (no.length) e.fields = `${no.map((x) => label(d.signers, x)).join(", ")} 님의 서명 칸이 없어요. 하나 이상 놓아 주세요.`; }
  return e;
}
/** 이어서 쓸 때 열 단계 */
export const resume = (d: Draft) => [0, 1, 2].find((i) => Object.keys(gaps(d, i)).length) ?? 3;
/** 사람을 빼면 그 사람의 칸도 뺀다. 다른 사람의 칸은 그대로 둔다. */
export const dropPerson = (d: Draft, key: string): Draft => ({ ...d, signers: d.signers.filter((x) => x.key !== key), fields: d.fields.filter((f) => f.s !== key) });
export const sizeText = (n: number) => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))}KB` : `${(n / 1024 / 1024).toFixed(1)}MB`;
/** 서식. 서명자는 이름 대신 역할만 담는다 */
export type Role = { key: string; me: boolean; role: string };
export type Tpl = { id: string; title: string; file_name: string; file_path: string; file_size: number; file_hash: string; pages: number; ord: Draft["ord"]; days: number; message: string; remind: boolean; roles: Role[]; fields: Field[]; used: number; used_at: string | null };
/** 처음 보여 줄 역할 이름. 상대가 여럿이면 번호를 붙인다 */
export const rolesOf = (people: Person[]): Role[] => { const n = people.filter((x) => !x.me).length; let i = 0; return people.map((x) => ({ key: x.key, me: x.me, role: x.me ? "나" : x.role?.trim() || (i++, n > 1 ? `상대 ${i}` : "상대") })); };
export const fromTpl = (t: Tpl, me: { name: string; org: string; email: string }): Draft => ({ ...blank(me), title: t.title, file_name: t.file_name, pages: t.pages, ord: t.ord, days: t.days, message: t.message, remind: t.remind, fields: t.fields, signers: t.roles.map((r) => person({ key: r.key, me: r.me, ...(r.me ? me : { role: r.role }) })) });
/** DB 한 줄. 보낸 뒤에는 서명자와 감사 기록이 붙는다 */
export type Row = Draft & { status: "draft" | "going" | "done" | "declined" | "void"; from_name: string; due_at: string | null; ended_at: string | null; why: string; file_hash: string; body_hash: string | null; final_hash: string | null; sealed_at: string | null; sign_copies: { name: string; email: string; mail_ok: boolean | null; got_at: string | null }[]; sign_signers: { id: string; no: number; me: boolean; name: string; org: string; email: string; step: Signer["step"]; step_at: string | null; mail_ok: boolean | null }[]; sign_events: { id: number; at: string; what: string; who: string; more: string; ip_head: string }[] };
/** 보낸 문서. 기한이 지났는데 끝나지 않았으면 만료로 본다 */
export function toSent(d: Row, now = new Date()): Doc {
  const due = new Date(d.due_at ?? 0), late = d.status === "going" && due < now, log = [...d.sign_events].sort((a, b) => a.id - b.id).map((e) => ({ what: e.what, who: e.who, at: new Date(e.at), more: [e.more, e.ip_head && `IP ${e.ip_head}`].filter(Boolean).join(", ") || undefined }));
  return { id: d.id, title: d.title, order: d.ord, remind: d.remind, final: d.sealed_at ? { file: d.file_hash, body: d.body_hash!, final: d.final_hash!, copies: d.sign_copies.map((c) => ({ name: c.name, email: c.email, ok: c.mail_ok, got: !!c.got_at })) } : undefined, status: late ? "expired" : (d.status as Doc["status"]), due, cc: d.cc, why: d.why || undefined, log: late ? [...log, { what: "만료", who: "시스템", at: due, more: undefined }] : log,
    signers: [...d.sign_signers].sort((a, b) => a.no - b.no).map((x) => ({ id: x.id, name: x.name, org: x.org, me: x.me, step: x.step, at: x.step_at ? new Date(x.step_at) : undefined, mailOk: x.mail_ok })) };
}
/** 작성 중인 문서를 목록에서 쓰는 모양 */
export const toDoc = (d: Draft): Doc => ({ id: d.id, title: d.title, order: d.ord, status: "draft", due: new Date(0), cc: d.cc, signers: d.signers.map((x) => ({ name: x.name || "이름 없음", org: x.org, me: x.me, step: "wait" })), log: [], note: resume(d) === 3 ? "보낼 준비가 됐어요" : ["", "서명자를 정할 차례예요", "서명 칸을 놓을 차례예요"][resume(d)] || "이름을 적을 차례예요" });
