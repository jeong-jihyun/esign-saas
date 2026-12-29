"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Modal } from "@/components/Modal";
import { Pad } from "@/components/Pad";
import { Page } from "@/components/Page";
import { toast } from "@/components/Shell";
import { useAccount } from "@/lib/account";
import { call } from "@/lib/api";
import { dateText, dayText } from "@/lib/doc";
import { KINDS, type Field } from "@/lib/draft";
import { openPdf, type Sheet } from "@/lib/pdf";

type Info = { state: string; title: string; from: { name: string; org: string }; name: string; me: boolean; login: boolean; mail: string; due: string; message: string };
type Open = Info & { url: string; pages: number; fields: Field[]; done: { name: string; at: string; sign: string; fields: Field[] }[] };
const SHUT: Record<string, [string, string]> = {
  none: ["열 수 없는 링크예요", "주소가 잘렸거나 지워진 계약서예요. 메일의 버튼을 다시 눌러 주세요."], signed: ["이미 서명했어요", "모두 서명하면 완료본 PDF를 메일로 보내 드려요."], declined: ["거절된 계약서예요", "더 서명할 수 없어요. 필요하면 보낸 사람에게 연락해 주세요."],
  void: ["취소된 계약서예요", "보낸 사람이 서명 요청을 취소했어요."], expired: ["서명 기한이 지났어요", "계속하려면 보낸 사람에게 다시 보내 달라고 해 주세요."], wait: ["아직 차례가 아니에요", "앞사람이 서명하면 메일로 알려 드려요."],
};
const note = (k: string) => ({ get: () => { try { return sessionStorage.getItem(k) ?? ""; } catch { return ""; } }, set: (v: string) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch { /* 저장이 막힌 브라우저 */ } } });
const Seal = ({ no, title, text, children }: { no?: boolean; title: string; text: string; children?: React.ReactNode }) => <div className="nar stack tcenter"><div className={no ? "seal no" : "seal"} aria-hidden="true">{no ? "거절" : "서명"}</div><h1>{title}</h1><p className="mu">{text}</p>{children}</div>;

function Decline({ token, close, done }: { token: string; close: () => void; done: () => void }) {
  const [why, setWhy] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const go = async () => { if (!why.trim()) return setErr("거절하는 이유를 적어 주세요"); setBusy(true); const r = await call({ a: "decline", token, why }, "me"); setBusy(false); if (r.ok) done(); else setErr(r.msg); };
  return <Modal title="거절하는 이유를 적어 주세요" close={close}><textarea className="in" aria-label="거절하는 이유" maxLength={300} placeholder="예: 2쪽 금액을 다시 확인해 주세요" value={why} onChange={(e) => { setWhy(e.target.value); setErr(""); }} />{err && <p className="err" role="alert">{err}</p>}<p className="s mu">보낸 사람에게 이유가 전해지고, 이 계약서는 더 진행되지 않아요.</p><button className="btn red" disabled={busy} onClick={() => void go()}>{busy ? "보내는 중" : "거절하기"}</button><button className="btn b2" onClick={close}>돌아가기</button></Modal>;
}
function Gate({ i, token, enter, deny }: { i: Info; token: string; enter: (session: string) => void; deny: () => void }) {
  const [code, setCode] = useState(""), [agree, setAgree] = useState(false), [asked, setAsked] = useState(false), [left, setLeft] = useState(0), [busy, setBusy] = useState(""), [err, setErr] = useState(""), box = useRef<HTMLInputElement>(null);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  const ask = async () => { setBusy("보내는 중"); setErr(""); const r = await call({ a: "code", token }, "guest"); setBusy(""); if (!r.ok) return setErr(r.msg); setAsked(true); setLeft(60); setCode(""); setTimeout(() => box.current?.focus(), 0); };
  const go = async () => {
    if (!i.me && !/^\d{6}$/.test(code)) { setErr("메일로 받은 숫자 6자리를 넣어 주세요"); box.current?.focus(); return; }
    if (!agree) return setErr("아래 동의에 표시해 주세요");
    setBusy("여는 중"); setErr(""); const r = await call<{ session: string }>({ a: "enter", token, code, agree }, i.me ? "me" : "guest"); setBusy(""); if (r.ok) enter(r.session); else setErr(r.msg);
  };
  return <div className="nar stack"><h1>{i.me ? <>내 계약서에<br /><em>서명</em>할 차례예요</> : <>{i.from.org ? `${i.from.org}에서` : `${i.from.name} 님이`}<br /><em>계약서 서명</em>을 요청했어요</>}</h1>
    <div className="card"><dl className="dl"><dt>문서</dt><dd className="any">{i.title}</dd><dt>보낸 사람</dt><dd>{i.from.name}</dd><dt>서명할 사람</dt><dd>{i.name}</dd><dt>기한</dt><dd>{dayText(new Date(i.due))}까지</dd></dl></div>
    {!i.me && i.message && <div className="card"><p className="any" style={{ whiteSpace: "pre-wrap" }}>{i.message}</p></div>}
    {i.me && !i.login ? <><p className="note">보낸 사람은 로그인해서 서명해요.</p><Link className="btn" href="/login" onClick={() => note("sainham.next").set(`/s/${token}`)}>로그인하고 서명하기</Link></> : <>
      {!i.me && (asked ? <div className="f"><label htmlFor="cd">메일로 받은 숫자 6자리</label><input ref={box} className="in code" id="cd" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} aria-describedby="cd-e" onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setErr(""); }} /><p className="s mu">{i.mail}로 보냈어요. 안 보이면 스팸함도 확인해 주세요.</p><button className="btn b2 sm" disabled={left > 0 || !!busy} onClick={() => void ask()}>{left > 0 ? `코드 다시 받기 (${left}초)` : "코드 다시 받기"}</button></div>
        : <p className="note">본인인지 확인하려고 <b>{i.mail}</b>로 숫자 6자리를 보내요.</p>)}
      {(i.me || asked) && <label className="ck"><input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setErr(""); }} /><span>계약서를 전자문서로 받고 전자서명하는 데 동의해요</span></label>}
      {err && <p className="err" role="alert" id="cd-e">{err}</p>}
      {i.me || asked ? <button className="btn" disabled={!!busy} onClick={() => void go()}>{busy || "계약서 읽기"}</button> : <button className="btn" disabled={!!busy} onClick={() => void ask()}>{busy || "확인 코드 받기"}</button>}
      <button className="btn b3" onClick={deny}>서명하지 않고 거절하기</button>
      {!i.me && <p className="s mu">가입하지 않아도 돼요. 코드를 넣기 전에는 계약서 내용이 보이지 않아요.</p>}</>}</div>;
}
function Read({ o, sheet, token, session, end, again, deny }: { o: Open; sheet: Sheet; token: string; session: string; end: () => void; again: (msg: string) => void; deny: () => void }) {
  const keep = useRef(note("sainham.sign." + token)).current, { profile } = useAccount();
  const [sign, setSign] = useState(keep.get), [checks, setChecks] = useState<string[]>([]), [seen, setSeen] = useState(false), [pad, setPad] = useState(false), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(""), last = useRef<HTMLDivElement>(null);
  useEffect(() => { const x = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setSeen(true); x.disconnect(); } }); if (last.current) x.observe(last.current); return () => x.disconnect(); }, []);
  const today = dateText(new Date()), value = (f: Field) => (f.t === "sign" ? sign : f.t === "check" ? checks.includes(f.id) && "✓" : f.t === "date" ? today : o.name), left = o.fields.filter((f) => !value(f)).sort((a, b) => a.p - b.p || a.y - b.y || a.x - b.x);
  const put = (png: string) => { setSign(png); keep.set(png); setPad(false); };
  const fill = (f: Field) => { if (f.t === "check") return setChecks((c) => (c.includes(f.id) ? c.filter((x) => x !== f.id) : [...c, f.id])); if (f.t !== "sign") return; if (!sign && o.me && profile.signature) { put(profile.signature); toast("저장해 둔 서명을 넣었어요. 다시 누르면 새로 그려요"); } else setPad(true); };
  const next = () => { const e = document.getElementById("f" + left[0].id); e?.scrollIntoView({ block: "center", behavior: "smooth" }); e?.focus({ preventScroll: true }); };
  const send = async () => { setBusy(true); setErr(""); const r = await call({ a: "submit", token, session, sign, checks, read: seen }, "me"); setBusy(false); if (r.ok) { keep.set(""); end(); } else if (r.again) again(r.msg); else setErr(r.msg); };
  const show = (f: Field, v: string, name: string) => f.t === "sign" ? <img src={v} alt={`${name} 서명`} /> : v;
  return <><div className="nar read"><div className="head"><h1>{o.title}</h1></div><p className="mu" style={{ marginBottom: 14 }}>끝까지 읽고, 색칠된 칸을 눌러 채워 주세요.</p>
    <div className="stack" style={{ gap: 18 }}>{sheet.ratios.map((_, p) => <div key={p}><Page sheet={sheet} p={p} lazy>
      {o.done.flatMap((x) => x.fields.filter((f) => f.p === p).map((f) => <div key={f.id} className="fd past" style={{ left: `${f.x}%`, top: `${f.y}%`, width: `${f.w}%`, height: `${f.h}%` }}>{show(f, f.t === "sign" ? x.sign : f.t === "date" ? dateText(new Date(x.at)) : f.t === "check" ? "✓" : x.name, x.name)}</div>))}
      {o.fields.filter((f) => f.p === p).map((f) => { const v = value(f), box = { "--c": "#1454A8", left: `${f.x}%`, top: `${f.y}%`, width: `${f.w}%`, height: `${f.h}%` } as React.CSSProperties; return f.t === "date" || f.t === "name" ? <div key={f.id} className="fd fill done" style={box}>{v}</div> : <button key={f.id} id={"f" + f.id} className={v ? "fd fill done" : "fd fill want"} style={box} aria-label={`${KINDS[f.t].name} 칸${v ? ", 채웠어요" : ""}`} onClick={() => fill(f)}>{v ? show(f, v, o.name) : KINDS[f.t].name}</button>; })}</Page><p className="s mu num" style={{ textAlign: "center", marginTop: 6 }}>{p + 1} / {sheet.pages}</p></div>)}</div><div ref={last} style={{ height: 1 }} />
    <button className="btn b3" style={{ marginTop: 14 }} onClick={deny}>서명하지 않고 거절하기</button></div>
    <div className="sbar"><div><b className="s" style={{ flex: 1 }} role="status">{left.length ? `남은 칸 ${left.length}개` : seen ? "모두 채웠어요" : "끝까지 읽어 주세요"}</b>{left.length ? <button className="btn sm go" onClick={next}>다음 칸으로</button> : <button className="btn sm go" disabled={!seen} onClick={() => setSure(true)}>서명 제출</button>}</div></div>
    {pad && <Pad name={o.name} label="이 서명 넣기" close={() => setPad(false)} done={put} />}
    {sure && <Modal title="이대로 서명을 제출할까요?" close={() => setSure(false)}><img className="mysign" src={sign} alt="내 서명" /><p>제출한 뒤에는 고칠 수 없어요.</p>{err && <p className="err" role="alert">{err}</p>}<button className="btn" disabled={busy} onClick={() => void send()}>{busy ? "제출하는 중" : "서명 제출"}</button><button className="btn b2" onClick={() => setSure(false)}>다시 보기</button></Modal>}</>;
}
export default function Sign() {
  const { token } = useParams<{ token: string }>(), a = useAccount(), pass = useRef(note("sainham.pass." + token)).current;
  const [i, setI] = useState<Info | null>(null), [o, setO] = useState<Open | null>(null), [sheet, setSheet] = useState<Sheet | null>(null), [err, setErr] = useState(""), [no, setNo] = useState(false), [end, setEnd] = useState<"" | "signed" | "declined">(""), [n, setN] = useState(0), who = a.step === "in" ? a.me!.id : "";
  const enter = async (session: string) => {
    pass.set(session); setErr(""); const r = await call<Open>({ a: "open", token, session }, "me"); if (!r.ok) { if (r.again) { pass.set(""); toast(r.msg); } else setErr(r.msg); return; }
    try { const f = await fetch(r.url); if (!f.ok) throw 0; const s = await openPdf(new Uint8Array(await f.arrayBuffer())); setSheet(s); setO(r); scrollTo(0, 0); } catch { setErr("계약서를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요"); }
  };
  useEffect(() => { if (a.step === "wait") return; let off = false; setErr(""); void call<Info>({ a: "info", token }, who ? "me" : "guest").then((r) => { if (off) return; if (!r.ok) return setErr(r.msg); setI(r); if (r.state === "open" && pass.get()) void enter(pass.get()); }); return () => { off = true; }; }, [token, a.step === "wait", who, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const home = i?.login && <Link className="btn" href="/docs">문서로 가기</Link>;
  if (end === "signed") return <Seal title="서명을 제출했어요" text={i?.me ? "다음 사람이 있으면 바로 메일로 알려요. 모두 서명하면 완료본이 만들어져요." : "모두 서명하면 완료본 PDF를 메일로 보내 드려요. 이 화면은 닫아도 돼요."}>{home}</Seal>;
  if (end === "declined") return <Seal no title="거절했다고 알렸어요" text="보낸 사람에게 이유를 전달했어요. 이 링크로는 더 서명할 수 없어요.">{home}</Seal>;
  if (err) return <div className="nar"><div className="empty stack"><p role="alert">{err}</p><button className="btn" onClick={() => { setI(null); setN(n + 1); }}>다시 불러오기</button></div></div>;
  if (!i) return <div className="nar"><div className="empty mu" role="status">계약서를 찾고 있어요.</div></div>;
  if (i.state !== "open") { const [t, x] = SHUT[i.state] ?? SHUT.none; return <div className="nar"><div className="empty stack"><h1>{t}</h1><p className="mu">{x}</p>{home}</div></div>; }
  return <>{o && sheet ? <Read o={o} sheet={sheet} token={token} session={pass.get()} end={() => { pass.set(""); setEnd("signed"); scrollTo(0, 0); }} again={(m) => { pass.set(""); setO(null); toast(m); }} deny={() => setNo(true)} /> : <Gate i={i} token={token} enter={(s) => void enter(s)} deny={() => setNo(true)} />}
    {no && <Decline token={token} close={() => setNo(false)} done={() => { pass.set(""); setNo(false); setEnd("declined"); scrollTo(0, 0); }} />}</>;
}
