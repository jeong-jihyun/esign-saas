// 사인함(PRJ-0119) 서버. 보내기, 링크 서명, 거절, 취소, 메일. 링크 값과 확인 코드는 기록에 남기지 않는다.
// 필요한 비밀 값(Supabase > Edge Functions > Secrets): GMAIL_USER, GMAIL_APP_PASSWORD
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@7";

const SITE = "https://sainham.vercel.app", MAKER = SITE, env = (k: string) => Deno.env.get(k) ?? "";
const KEY = (() => { try { return JSON.parse(env("SUPABASE_SECRET_KEYS")).default || env("SUPABASE_SERVICE_ROLE_KEY"); } catch { return env("SUPABASE_SERVICE_ROLE_KEY"); } })();
const db = createClient(env("SUPABASE_URL"), KEY, { auth: { persistSession: false, autoRefreshToken: false } });
// deno-lint-ignore no-explicit-any
type Row = any;
class Say extends Error { constructor(msg: string, public more: Row = {}) { super(msg); } }
const must = (r: Row): Row => { if (r.error) throw r.error; return r.data; };
const sha = async (s: string | ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", typeof s === "string" ? new TextEncoder().encode(s) : s))].map((x) => x.toString(16).padStart(2, "0")).join("");
const rand = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
const six = () => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 4294000000); return String(a[0] % 1000000).padStart(6, "0"); };
const day = (t: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" }).format(new Date(t));
const mask = (m: string) => m.replace(/^(.{1,2})[^@]*(@.*)$/, "$1***$2"), line = (s: string) => s.replace(/\s+/g, " ").trim();
const from = (d: Row) => d.from_org ? line(d.from_org) + "에서" : line(d.from_name) + " 님이", url = (s: Row) => `${SITE}/s/${s.token}`;

const box = env("GMAIL_USER") && env("GMAIL_APP_PASSWORD") ? nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: env("GMAIL_USER").trim(), pass: env("GMAIL_APP_PASSWORD").replace(/\s/g, "") }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 }) : null;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
type Mail = { to: string; subject: string; head: string; rows?: [string, string][]; body?: string; code?: string; button?: [string, string]; foot?: string; replyTo?: string };
async function mail(m: Mail): Promise<boolean> {
  if (!box || !m.to || !must(await db.rpc("sign_mail_ok"))) return false;
  const text = [m.head, ...(m.rows ?? []).map(([a, b]) => `${a}: ${b}`), m.body, m.code, m.button && `${m.button[0]}: ${m.button[1]}`, m.foot].filter(Boolean).join("\n\n");
  const html = `<div style="background:#EEF6FA;padding:24px 12px;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#1B2230"><div style="max-width:480px;margin:auto;background:#fff;border-radius:20px;padding:28px 24px"><p style="margin:0 0 18px;font-weight:800;color:#1454A8;font-size:18px">사인함</p><h1 style="margin:0 0 18px;font-size:22px;line-height:1.45">${esc(m.head)}</h1>${m.rows ? `<table style="width:100%;font-size:15px;line-height:1.6;margin-bottom:16px">${m.rows.map(([a, b]) => `<tr><td style="color:#5B6678;width:84px;vertical-align:top;padding:3px 0">${esc(a)}</td><td style="font-weight:600;padding:3px 0">${esc(b)}</td></tr>`).join("")}</table>` : ""}${m.body ? `<p style="background:#EAF5FA;border-radius:14px;padding:14px 16px;font-size:15px;line-height:1.6;white-space:pre-wrap;margin:0 0 18px">${esc(m.body)}</p>` : ""}${m.code ? `<p style="font-size:34px;font-weight:800;letter-spacing:8px;text-align:center;margin:8px 0 20px">${m.code}</p>` : ""}${m.button ? `<a href="${m.button[1]}" style="display:block;background:#1F78D1;color:#fff;text-decoration:none;text-align:center;font-weight:800;font-size:17px;padding:16px;border-radius:14px">${esc(m.button[0])}</a>` : ""}${m.foot ? `<p style="color:#5B6678;font-size:13px;line-height:1.6;margin:18px 0 0">${esc(m.foot)}</p>` : ""}</div></div>`;
  for (let i = 0; i < 2; i++) try { await box.sendMail({ from: { name: "사인함", address: env("GMAIL_USER").trim() }, to: m.to, replyTo: m.replyTo || undefined, subject: line(m.subject), text, html }); return true; } catch (e) { console.error("메일 실패", (e as Row).code ?? "", (e as Row).responseCode ?? ""); if ((e as Row).responseCode >= 500) break; }
  return false;
}
const ownerMail = async (d: Row): Promise<string> => (await db.auth.admin.getUserById(d.owner)).data.user?.email || (d.signers as Row[]).find((x) => x.me)?.email || "";
/** 완료본 만들기를 맡긴다. PDF를 합치는 일은 Vercel(/api/seal)이 하고, 한 번만 쓰는 열쇠로 자료를 주고받는다 */
async function seal(id: string): Promise<string> {
  const key = rand(), r = must(await db.rpc("sign_seal_start", { p_doc: id, p_key: await sha(key) })); if (r !== "ok") return r;
  const x = await fetch(`${MAKER}/api/seal`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, key }) }).then((y) => y.json()).catch(() => null);
  if (!x?.ok) { console.error("완료본 만들기 실패"); await db.from("sign_docs").update({ seal_at: null }).eq("id", id).is("sealed_at", null); return "fail"; } return "ok";
}
const later = (p: Promise<unknown>) => { const q = p.catch((e) => console.error("뒤에서 하던 일 실패", (e as Row)?.message ?? "")); (globalThis as Row).EdgeRuntime?.waitUntil(q); };
const give = async (d: Row, c: Row) => { const ok = await mail({ to: c.email, subject: `[사인함] 완료본이 도착했어요: ${line(d.title)}`, head: "모두 서명해서 계약이 완료됐어요", rows: [["문서", line(d.title)], ["보낸 사람", line([d.from_org, d.from_name].filter(Boolean).join(" "))], ["내려받기", `${day(c.until)}까지`]], button: ["완료본 PDF 받기", `${SITE}/d/${c.token}`], foot: "서명과 감사 기록이 들어 있는 완료본이에요. 기간이 지나면 이 링크로 받을 수 없으니 지금 저장해 두세요. 이 메일을 다른 사람에게 전하면 그 사람도 완료본을 볼 수 있어요." }); must(await db.from("sign_copies").update({ mail_ok: ok, mailed_at: new Date().toISOString() }).eq("id", c.id).select("id")); return ok; };
const pdfUrl = async (d: Row) => must(await db.storage.from("sign-docs").createSignedUrl(d.final_path, 120, { download: `${line(d.title).replace(/[\\/:*?"<>|]/g, " ")} 완료본.pdf` })).signedUrl;
/** 서명 요청 메일. 보낸 결과를 서명자에 적는다 */
async function ask(d: Row, s: Row, how: "" | "again" | "later" = "") {
  if (s.me) return true;
  const until = day(d.due_at);
  const ok = await mail({ to: s.email, replyTo: await ownerMail(d), subject: how === "later" ? `[사인함] 서명 기한이 ${until}까지로 늘었어요: ${line(d.title)}` : `[사인함] ${how ? "다시 알림: " : ""}${from(d)} 계약서 서명을 요청했어요`, head: how === "later" ? `${line(s.name)} 님, 서명 기한이 ${until}까지로 늘었어요` : how ? `${line(s.name)} 님, 아직 서명을 기다리고 있어요` : `${line(s.name)} 님, ${from(d)} 계약서 서명을 요청했어요`, rows: [["문서", line(d.title)], ["보낸 사람", line([d.from_org, d.from_name].filter(Boolean).join(" "))], ["서명 기한", `${until}까지`]], body: d.message || undefined, button: ["계약서 읽고 서명하기", url(s)], foot: "가입하지 않아도 서명할 수 있어요. 이 링크는 받은 분만 쓰는 것이니 다른 사람에게 전하지 마세요. 모르는 곳에서 온 요청이면 누르지 말고 지워 주세요." });
  must(await db.from("sign_signers").update({ mailed_at: new Date().toISOString(), mail_ok: ok }).eq("id", s.id).select("id"));
  return ok;
}
/** 매시간 예약으로 불린다. 누가 불러도 할 일이 있을 때만 움직이고, 같은 알림은 두 번 보내지 않는다. 메일은 한국 시각 아침 9시부터 밤 9시 사이에만 */
const awake = () => { const h = new Date(Date.now() + 9 * 3600e3).getUTCHours(); return h >= 9 && h < 21; };
async function tick() {
  const stuck: Row[] = must(await db.from("sign_docs").select("id").eq("status", "done").is("sealed_at", null).gt("ended_at", new Date(Date.now() - 2 * 864e5).toISOString()).order("ended_at").limit(3)); for (const x of stuck) await seal(x.id);
  if (!awake()) return;
  const each = async (ids: string[], f: (id: string) => Promise<void>) => { for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map((id) => f(id).catch((e) => console.error("알림 실패", (e as Row)?.message ?? "")))); };
  await each(must(await db.rpc("sign_due_remind", { p_max: 24 })), async (id) => {
    const s: Row = must(await db.from("sign_signers").select("*,sign_docs(*)").eq("id", id).single()), d = s.sign_docs;
    const ok = s.me ? await mail({ to: await ownerMail(d), subject: `[사인함] 내가 서명할 차례예요: ${line(d.title)}`, head: "내가 서명할 차례예요", rows: [["문서", line(d.title)], ["서명 기한", `${day(d.due_at)}까지`]], body: d.ord === "seq" && (d.signers as Row[]).length > 1 ? "내가 서명해야 다음 사람에게 메일이 가요." : undefined, button: ["내 서명하기", `${SITE}/docs?id=${d.id}`] }) : await ask(d, s, "again");
    if (ok) must(await db.rpc("sign_log", { p_doc: d.id, p_what: "자동 알림", p_who: s.name, p_more: "", p_ip: "", p_ua: "" }));
  });
  await each(must(await db.rpc("sign_due_expired", { p_max: 24 })), async (id) => {
    const d: Row = must(await db.from("sign_docs").select("*,sign_signers(name,step,no)").eq("id", id).single()), left = (d.sign_signers as Row[]).filter((x) => x.step !== "signed").sort((a, b) => a.no - b.no).map((x) => line(x.name)).join(", ");
    await mail({ to: await ownerMail(d), subject: `[사인함] 기한이 지나 만료됐어요: ${line(d.title)}`, head: "기한이 지나 계약서가 만료됐어요", rows: [["문서", line(d.title)], ["서명 기한", `${day(d.due_at)}까지`], ["남은 서명자", left]], button: ["고쳐서 새로 보내기", `${SITE}/docs?id=${d.id}`], foot: "받은 링크로는 더 서명할 수 없어요. 같은 내용으로 새로 보내려면 문서 화면에서 '고쳐서 새로 보내기'를 눌러 주세요." });
  });
}
const state = (d: Row, s: Row) => s.step === "signed" ? "signed" : d.status === "declined" ? "declined" : d.status === "void" ? "void" : d.status !== "going" ? "none" : new Date(d.due_at) < new Date() ? "expired" : s.step === "wait" ? "wait" : "open";
const CLOSED = "지금은 서명할 수 없는 계약서예요. 화면을 새로고침해 주세요";

Deno.serve(async (req) => {
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "POST", "cache-control": "no-store" };
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const out = (x: Row) => new Response(JSON.stringify(x), { headers: { ...cors, "content-type": "application/json; charset=utf-8" } });
  try {
    if (req.method !== "POST" || Number(req.headers.get("content-length") ?? 0) > 400000) throw new Say("잘못된 요청이에요");
    const q: Row = await req.json().catch(() => ({})), ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(), ua = req.headers.get("user-agent") ?? "", log = { p_ip: ip, p_ua: ua };
    const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""), user = async () => (jwt.split(".").length === 3 ? (await db.auth.getUser(jwt)).data.user : null);

    if (q.a === "tick") { later(tick()); return out({ ok: true }); }
    // 완료본을 만드는 쪽(Vercel). 열쇠가 맞을 때만
    if (q.a === "job" || q.a === "sealed") {
      if (!/^[0-9a-f-]{36}$/.test(q.id ?? "") || !/^[0-9a-f]{48}$/.test(q.key ?? "")) throw new Say("잘못된 요청이에요");
      const d: Row = must(await db.from("sign_docs").select("*").eq("id", q.id).eq("seal_key", await sha(q.key)).is("sealed_at", null).maybeSingle()); if (!d) throw new Say("잘못된 요청이에요");
      const to = `${d.owner}/final-${d.id}.pdf`;
      if (q.a === "job") {
        const ss: Row[] = must(await db.from("sign_signers").select("*").eq("doc", d.id).order("no")), ev: Row[] = must(await db.from("sign_events").select("*").eq("doc", d.id).order("id")), up = must(await db.storage.from("sign-docs").createSignedUploadUrl(to, { upsert: true }));
        const head = (s: Row) => ev.find((e) => e.what === "서명" && e.who === s.name && +new Date(e.at) === +new Date(s.step_at))?.ip_head ?? "";
        return out({ ok: true, url: must(await db.storage.from("sign-docs").createSignedUrl(d.file_path, 120)).signedUrl, upload: up.signedUrl, job: { title: line(d.title), id: d.id, from: line([d.from_org, d.from_name].filter(Boolean).join(" ")), sent: d.sent_at, done: d.ended_at, hash: d.file_hash, order: d.ord, fields: d.fields, signers: ss.map((s) => ({ key: s.key, name: s.name, org: s.org, mail: s.me ? "" : mask(s.email), me: s.me, at: s.step_at, ip: head(s), sign: s.signature })), events: ev.map((e) => ({ at: e.at, what: e.what, who: e.who, more: e.more, ip: e.ip_head })) } });
      }
      const f = await db.storage.from("sign-docs").download(to), bytes = f.data && await f.data.arrayBuffer(); if (!bytes || await sha(bytes) !== q.final || !/^[0-9a-f]{64}$/.test(q.body ?? "")) throw new Say("완료본이 맞지 않아요");
      if (must(await db.rpc("sign_seal_end", { p_doc: d.id, p_key: await sha(q.key), p_path: to, p_size: bytes.byteLength, p_body: q.body, p_final: q.final, p_owner_mail: await ownerMail(d) })) !== "ok") throw new Say("잘못된 요청이에요");
      const cs: Row[] = must(await db.from("sign_copies").select("*").eq("doc", d.id)); later(Promise.all(cs.map((c) => give(d, c)))); return out({ ok: true });
    }
    // 완료본 내려받기 링크(30일)
    if (typeof q.copy === "string") {
      const c: Row = /^[0-9a-f]{48}$/.test(q.copy) ? must(await db.from("sign_copies").select("*,sign_docs(*)").eq("token", q.copy).maybeSingle()) : null; if (!c) return out({ ok: true, state: "none" });
      const d = c.sign_docs, base = { ok: true, state: new Date(c.until) < new Date() ? "old" : "open", title: d.title, from: { name: d.from_name, org: d.from_org }, until: c.until, size: d.final_size };
      if (q.a === "get" && base.state === "open") { if (!c.got_at) { await db.from("sign_copies").update({ got_at: new Date().toISOString() }).eq("id", c.id); await db.rpc("sign_log", { p_doc: d.id, p_what: "완료본 받음", p_who: c.name, p_more: "", ...log }); } return out({ ...base, url: await pdfUrl(d) }); }
      return out(base);
    }
    // 링크를 받은 사람
    if (typeof q.token === "string") {
      if (!/^[0-9a-f]{48}$/.test(q.token)) return out({ ok: true, state: "none" });
      const s: Row = must(await db.from("sign_signers").select("*,sign_docs(*)").eq("token", q.token).maybeSingle()); if (!s) return out({ ok: true, state: "none" });
      const d = s.sign_docs, st = state(d, s), mine = s.me && (await user())?.id === d.owner;
      const base = { ok: true, state: st, title: d.title, from: { name: d.from_name, org: d.from_org }, name: s.name, me: s.me, login: mine, mail: mask(s.email), due: d.due_at, message: d.message };
      if (q.a === "info") return out(base);
      if (st !== "open") throw new Say(CLOSED, { state: st });
      const locked = (r: Row) => r.r === "locked" ? new Say(`5번 틀려서 잠겼어요. ${r.min}분 뒤에 다시 해 주세요`) : r.r === "state" ? new Say(CLOSED) : null;
      if (q.a === "code") {
        if (s.me) throw new Say("보낸 사람은 로그인해서 서명해 주세요");
        const code = six(), r: Row = must(await db.rpc("sign_code", { p_signer: s.id, p_hash: await sha(s.token + code) }));
        if (r.r !== "ok") throw locked(r) ?? new Say(r.r === "wait" ? `${r.sec}초 뒤에 다시 받을 수 있어요` : "오늘은 코드를 더 받을 수 없어요. 내일 다시 해 주세요");
        if (!await mail({ to: s.email, subject: `[사인함] 확인 코드 ${code}`, head: "계약서를 열 확인 코드예요", rows: [["문서", line(d.title)]], code, foot: "10분 동안 쓸 수 있어요. 요청하지 않았다면 이 메일을 지워 주세요. 코드를 다른 사람에게 알려 주지 마세요." })) {
          await db.from("sign_signers").update({ code_at: null, code_hash: null }).eq("id", s.id); throw new Say("코드 메일을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요");
        }
        return out({ ok: true });
      }
      if (q.a === "enter") {
        if (q.agree !== true) throw new Say("전자문서와 전자서명에 동의해 주세요");
        if (s.me && !mine) throw new Say("보낸 사람은 로그인해서 서명해 주세요");
        if (!mine && !/^\d{6}$/.test(q.code ?? "")) throw new Say("메일로 받은 숫자 6자리를 넣어 주세요");
        const session = rand(), r: Row = must(await db.rpc("sign_enter", { p_signer: s.id, p_hash: mine ? "" : await sha(s.token + q.code), p_login: mine, p_session: await sha(session), ...log }));
        if (r.r !== "ok") throw locked(r) ?? new Say(r.r === "bad" ? `코드가 맞지 않아요. ${r.left}번 더 넣을 수 있어요` : "코드를 쓸 수 있는 시간이 지났어요. 코드를 다시 받아 주세요");
        return out({ ok: true, session });
      }
      if (q.a === "decline" && mine === s.me) { // 코드 확인 전에도 거절할 수 있다
        const why = String(q.why ?? "").trim().slice(0, 300); if (!why) throw new Say("거절하는 이유를 적어 주세요");
        const r: Row = must(await db.rpc("sign_decline", { p_signer: s.id, p_why: why, ...log })); if (r.r !== "ok") throw new Say(CLOSED);
        if (!s.me) await mail({ to: await ownerMail(d), subject: `[사인함] ${line(s.name)} 님이 서명을 거절했어요`, head: `${line(s.name)} 님이 서명을 거절했어요`, rows: [["문서", line(d.title)]], body: why, button: ["문서 보기", `${SITE}/docs?id=${d.id}`] });
        return out({ ok: true });
      }
      if (!s.session_hash || s.session_hash !== await sha(String(q.session ?? "")) || new Date(s.session_until) < new Date()) throw new Say("확인한 지 오래돼서 닫혔어요. 다시 확인해 주세요", { again: true });
      if (q.a === "open") {
        const others: Row[] = must(await db.from("sign_signers").select("key,name,step_at,signature").eq("doc", d.id).eq("step", "signed")), link = must(await db.storage.from("sign-docs").createSignedUrl(d.file_path, 120));
        return out({ ...base, url: link.signedUrl, pages: d.pages, fields: d.fields.filter((f: Row) => f.s === s.key), done: others.map((o) => ({ name: o.name, at: o.step_at, sign: o.signature, fields: d.fields.filter((f: Row) => f.s === o.key) })) });
      }
      if (q.a === "submit") {
        const need = d.fields.filter((f: Row) => f.s === s.key && f.t === "check").map((f: Row) => f.id), sign = String(q.sign ?? "");
        if (!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(sign) || sign.length > 200000) throw new Say("서명을 다시 그려 주세요");
        if (q.read !== true || need.some((id: string) => !(q.checks ?? []).includes(id))) throw new Say("끝까지 읽고 모든 칸을 채워 주세요");
        const r: Row = must(await db.rpc("sign_finish", { p_signer: s.id, p_signature: sign, ...log })); if (r.r !== "ok") throw new Say(CLOSED);
        if (r.next) await ask(d, must(await db.from("sign_signers").select("*").eq("id", r.next).single()));
        if (r.done) later(seal(d.id));
        return out({ ok: true, done: r.done });
      }
      throw new Say("잘못된 요청이에요");
    }

    // 보낸 사람
    const me = await user(); if (!me) throw new Say("로그인이 풀렸어요. 다시 로그인해 주세요");
    if (q.a === "erase") {
      const docs: Row[] = must(await db.from("sign_docs").select("status,due_at").eq("owner", me.id)); if (docs.some((x) => x.status === "going" && new Date(x.due_at) > new Date())) throw new Say("서명 중인 계약서가 있어요. 먼저 보내기를 취소해 주세요");
      const files = must(await db.storage.from("sign-docs").list(me.id, { limit: 200 })); if (files.length) must(await db.storage.from("sign-docs").remove(files.map((f: Row) => `${me.id}/${f.name}`)));
      must(await db.from("sign_docs").delete().eq("owner", me.id).select("id")); must(await db.from("sign_templates").delete().eq("owner", me.id).select("id")); return out({ ok: true });
    }
    if (!/^[0-9a-f-]{36}$/.test(q.id ?? "")) throw new Say("잘못된 요청이에요");
    const d: Row = must(await db.from("sign_docs").select("*").eq("id", q.id).eq("owner", me.id).maybeSingle()); if (!d) throw new Say("찾는 계약서가 없어요");
    const people = async () => must(await db.from("sign_signers").select("*").eq("doc", d.id).order("no")) as Row[], open = d.status === "going" && new Date(d.due_at) > new Date();
    if (q.a === "send") {
      if (!box) throw new Say("메일 보내기 설정이 아직 안 됐어요. 계약서는 저장돼 있어요");
      const p: Row = must(await db.from("sign_profiles").select("name,company").eq("owner", me.id).maybeSingle()), ss: Row[] = d.signers, ok = (m: string) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>.]{2,}$/.test(m);
      if (!p?.name?.trim()) throw new Say("마이에서 이름을 먼저 적어 주세요");
      if (!ss.length || ss.length > 4 || ss.filter((x) => x.me).length > 1 || new Set(ss.map((x) => x.key)).size !== ss.length || ss.some((x) => !String(x.name ?? "").trim() || (!x.me && !ok(String(x.email ?? "").trim())) || !d.fields.some((f: Row) => f.s === x.key && f.t === "sign")) || d.fields.some((f: Row) => !ss.some((x) => x.key === f.s) || !(f.p >= 0 && f.p < d.pages))) throw new Say("서명자나 서명 칸이 빠졌어요. 앞 단계를 확인해 주세요");
      const file = await db.storage.from("sign-docs").download(d.file_path); if (file.error || await sha(await file.data!.arrayBuffer()) !== d.file_hash) throw new Say("올린 파일이 저장할 때와 달라요. 계약서를 다시 올려 주세요");
      const r = must(await db.rpc("sign_send", { p_doc: d.id, p_owner: me.id, p_name: p.name.trim(), p_org: (p.company ?? "").trim(), p_seen: d.updated_at, ...log }));
      if (r !== "ok") throw new Say(r === "limit" ? "하루에 20건까지 보낼 수 있어요. 내일 다시 보내 주세요" : r === "changed" ? "저장하는 중이에요. 잠시 뒤 다시 눌러 주세요" : "이미 보낸 계약서예요");
      const now: Row = must(await db.from("sign_docs").select("*").eq("id", d.id).single()), to = (await people()).filter((x) => x.step === "sent"), sent = await Promise.all(to.map((x) => ask(now, x)));
      return out({ ok: true, failed: to.filter((_, i) => !sent[i]).map((x) => x.name) });
    }
    if (q.a === "remind") {
      const s = (await people()).find((x) => x.id === q.signer); if (!open || !s || s.me || !["sent", "viewed"].includes(s.step)) throw new Say(CLOSED);
      const wait = s.mail_ok && s.mailed_at ? 600 - (Date.now() - +new Date(s.mailed_at)) / 1000 : 0; if (wait > 0) throw new Say(`방금 보냈어요. ${Math.ceil(wait / 60)}분 뒤에 다시 보낼 수 있어요`);
      if (!await ask(d, s, "again")) throw new Say("메일을 보내지 못했어요. 메일 주소를 확인하거나 링크를 복사해 보내 주세요");
      must(await db.rpc("sign_log", { p_doc: d.id, p_what: "다시 알림", p_who: s.name, p_more: "", ...log })); return out({ ok: true });
    }
    if (q.a === "extend") {
      const r: Row = must(await db.rpc("sign_extend", { p_doc: d.id, p_owner: me.id, p_days: Number(q.days), ...log }));
      if (r.r !== "ok") throw new Say(({ many: "기한은 다섯 번까지 늘릴 수 있어요", far: "오늘부터 90일 안으로만 늘릴 수 있어요", state: "이미 끝났거나 기한이 지난 계약서예요" } as Row)[r.r] ?? "잘못된 요청이에요");
      const to = (await people()).filter((x) => !x.me && ["sent", "viewed"].includes(x.step)), sent = await Promise.all(to.map((x) => ask({ ...d, due_at: r.due }, x, "later"))); return out({ ok: true, failed: to.filter((_, i) => !sent[i]).map((x) => x.name) });
    }
    if (q.a === "signs") return out({ ok: true, signs: (await people()).filter((x) => x.step === "signed").map((x) => ({ no: x.no, at: x.step_at, sign: x.signature })) });
    if (q.a === "link") { const s = (await people()).find((x) => x.id === q.signer); if (!open || !s || !["sent", "viewed"].includes(s.step)) throw new Say(CLOSED); return out({ ok: true, url: url(s) }); }
    if (q.a === "void") {
      const to = (await people()).filter((x) => !x.me && ["sent", "viewed"].includes(x.step)); if (must(await db.rpc("sign_void", { p_doc: d.id, p_owner: me.id, ...log })) !== "ok") throw new Say("이미 끝난 계약서예요");
      await Promise.all(to.map((x) => mail({ to: x.email, subject: `[사인함] 서명 요청이 취소됐어요: ${line(d.title)}`, head: "서명 요청이 취소됐어요", rows: [["문서", line(d.title)], ["보낸 사람", line([d.from_org, d.from_name].filter(Boolean).join(" "))]], foot: "받은 링크로는 더 서명할 수 없어요." }))); return out({ ok: true });
    }
    if (q.a === "seal") { const r = d.sealed_at ? "sealed" : await seal(d.id); if (r === "fail" || r === "state") throw new Say("완료본을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요"); return out({ ok: true, state: r }); }
    if (q.a === "final") { if (!d.sealed_at) throw new Say("완료본을 아직 만들고 있어요"); return out({ ok: true, url: await pdfUrl(d) }); }
    if (q.a === "copies") {
      if (!d.sealed_at) throw new Say("완료본을 아직 만들고 있어요"); const cs: Row[] = must(await db.from("sign_copies").select("*").eq("doc", d.id)), wait = Math.max(0, ...cs.filter((c) => c.mail_ok).map((c) => 600 - (Date.now() - +new Date(c.mailed_at)) / 1000)); if (wait > 0) throw new Say(`방금 보냈어요. ${Math.ceil(wait / 60)}분 뒤에 다시 보낼 수 있어요`);
      const until = new Date(Date.now() + 30 * 864e5).toISOString(), sent = await Promise.all(cs.map(async (c) => { await db.from("sign_copies").update({ until }).eq("id", c.id); return await give(d, { ...c, until }); })), bad = cs.filter((_, i) => !sent[i]).map((c) => c.name); if (bad.length) throw new Say(`${bad.join(", ")} 님에게 메일을 보내지 못했어요. 메일 주소를 확인해 주세요`); return out({ ok: true });
    }
    if (q.a === "drop") {
      if (open) throw new Say("서명 중인 계약서는 먼저 보내기를 취소해 주세요");
      must(await db.from("sign_docs").delete().eq("id", d.id).select("id")); await db.storage.from("sign-docs").remove([d.file_path, d.final_path].filter(Boolean)); return out({ ok: true });
    }
    throw new Say("잘못된 요청이에요");
  } catch (e) {
    if (e instanceof Say) return out({ ok: false, msg: e.message, ...e.more });
    console.error("서버 오류", (e as Row)?.code ?? "", (e as Row)?.message ?? ""); return out({ ok: false, msg: "잠시 문제가 생겼어요. 조금 뒤 다시 해 주세요" });
  }
});
