"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Photo } from "@/components/art";
import { Icon, type IconName } from "@/components/icons";
import { Place } from "@/components/Place";
import { SaveTemplate } from "@/components/SaveTemplate";
import { toast } from "@/components/Shell";
import { load, saveProfile, useAccount } from "@/lib/account";
import { call } from "@/lib/api";
import { dayText, koreaTime } from "@/lib/doc";
import { blank, COLORS, DAYS, dropPerson, gaps, label, MAX, person, resume, sizeText, type Draft } from "@/lib/draft";
import { loadDrafts, readFile, saveDraft, useDrafts } from "@/lib/drafts";
import { openPdf, PdfError, readText, type Sheet } from "@/lib/pdf";

const STEPS = ["문서", "서명자", "서명 칸", "확인"], ASK = ["어떤 계약서를 보낼까요?", "누가 서명하나요?", "어디에 서명하나요?", "이대로 맞나요?"];
const INTRO: [IconName, string, string][] = [["up", "계약서 올리기", "PDF를 올리고 이름을 적어요"], ["my", "서명자 정하기", "이름과 메일, 서명 순서를 정해요"], ["pen", "서명 칸 놓기", "계약서 위 원하는 자리를 눌러요"], ["send", "링크 보내기", "상대는 가입 없이 휴대폰으로 서명해요"]];

function Wizard({ first }: { first: Draft }) {
  const router = useRouter(), saved = useRef(first.updated_at ? first : null), [d, setD] = useState(first), [step, setStep] = useState(() => (first.updated_at ? resume(first) : 0));
  const [sheet, setSheet] = useState<Sheet | null>(null), [file, setFile] = useState<Uint8Array | null>(null), [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(""), [state, setState] = useState<"" | "저장하는 중" | "저장됨" | "저장 못 함">(""), [bond, setBond] = useState(false), [lost, setLost] = useState(false), [tpl, setTpl] = useState(false);
  const pick = useRef<HTMLInputElement>(null), head = useRef<HTMLHeadingElement>(null), live = useRef(d), raw = useRef(file), chain = useRef<Promise<unknown>>(Promise.resolve()); live.current = d; raw.current = file;
  const set = useCallback((f: (d: Draft) => Draft) => { setD(f); setErr({}); }, []);
  // 저장은 한 줄로 세워서 늦게 끝난 옛 저장이 새 내용을 덮지 않게 한다
  const save = useCallback((bytes?: Uint8Array) => {
    const run = async () => { const v = live.current; if (!bytes && v === saved.current) return ""; setState("저장하는 중"); const r = await saveDraft(v, bytes).catch(() => ({ d: v, err: "저장하지 못했어요. 인터넷 연결을 확인해 주세요" })); if (r.err) { setState("저장 못 함"); return r.err; }
      if (bytes) { const { file_path, file_hash, file_size, updated_at } = r.d; saved.current = v; setD((x) => { const y = { ...x, file_path, file_hash, file_size, updated_at }; if (x === v) saved.current = y; return y; }); } else saved.current = v; setState("저장됨"); return ""; };
    const p = chain.current.then(run, run); chain.current = p; return p;
  }, []);
  // 한 번 저장한 뒤에는 고칠 때마다 알아서 저장한다. 화면을 떠날 때 남은 것도 저장한다
  useEffect(() => { if (!saved.current || d === saved.current || file) return; const t = setTimeout(() => void save(), 1200); return () => clearTimeout(t); }, [d, file, save]);
  useEffect(() => () => { if (saved.current && !raw.current && live.current !== saved.current) void save(); }, [save]);
  // 이어서 쓸 때는 올려 둔 파일을 내려받는다
  useEffect(() => { if (!saved.current) return; let off = false; readFile(saved.current).then((b) => (b ? openPdf(b) : null)).then((s) => { if (off) return; if (s) setSheet((x) => x ?? s); else setLost(true); }, () => { if (!off) setLost(true); }); return () => { off = true; }; }, []);
  useEffect(() => { if (step === 3 && sheet) void readText(sheet).then((r) => setBond(r.bond), () => {}); }, [step, sheet]);
  const go = (n: number) => { setStep(n); setErr({}); scrollTo({ top: 0 }); setTimeout(() => head.current?.focus({ preventScroll: true }), 0); };
  const take = async (name: string, get: () => Promise<ArrayBuffer>, size = 0) => {
    if (size > MAX.size) return setErr({ file: `20MB까지 올릴 수 있어요. 이 파일은 ${sizeText(size)}예요` });
    setBusy("읽는 중"); setErr({});
    try {
      const b = new Uint8Array(await get()), s = await openPdf(b, true), had = d.fields.filter((f) => f.p >= s.pages).length; if (sheet) void sheet.doc.loadingTask.destroy();
      setSheet(s); setFile(b); setLost(false); set((v) => ({ ...v, file_name: name.slice(-200), file_size: b.length, pages: s.pages, title: v.title || name.replace(/\.pdf$/i, "").slice(0, 100), fields: v.fields.filter((f) => f.p < s.pages) }));
      if (d.fields.length) toast(had ? `없어진 쪽의 칸 ${had}개를 뺐어요. 남은 칸 자리를 확인해 주세요` : "파일을 바꿨어요. 서명 칸 자리를 확인해 주세요");
    } catch (e) { setErr({ file: e instanceof PdfError ? e.message : "파일을 읽지 못했어요. 다시 골라 주세요" }); }
    setBusy("");
  };
  const next = async () => {
    const e = gaps(d, step), k = Object.keys(e)[0]; if (k) { setErr(e); setTimeout(() => document.getElementById(k)?.focus(), 0); return; }
    setBusy(file ? "올리는 중" : "저장하는 중"); const bad = await save(file ?? undefined); setBusy("");
    if (bad) return toast(bad);
    if (file) { setFile(null); router.replace(`/send?id=${d.id}`, { scroll: false }); }
    if (step < 3) return go(step + 1);
    // 이름과 회사를 한 번도 저장하지 않았으면 지금 보이는 값으로 저장하고 보낸다
    setBusy("보내는 중"); const r = (await saveProfile({}).catch(() => false)) ? await call<{ failed: string[] }>({ a: "send", id: d.id }) : { ok: false as const, msg: "보내지 못했어요. 인터넷 연결을 확인해 주세요" }; setBusy("");
    if (!r.ok) return setErr({ send: r.msg });
    void loadDrafts(me!.id); toast(r.failed.length ? `${r.failed.join(", ")} 님에게 메일이 안 갔어요. 링크를 복사해 보내 주세요` : d.ord === "seq" && d.signers[0].me ? "보냈어요. 먼저 내가 서명하면 돼요" : "서명 링크를 보냈어요"); router.push(`/docs?id=${d.id}`);
  };
  const er = (k: string) => err[k] && <p className="err" role="alert" id={k + "-e"}>{err[k]}</p>, bad = (k: string) => ({ id: k, "aria-invalid": !!err[k] || undefined, "aria-describedby": err[k] ? k + "-e" : undefined });
  const who = (key: string, x: Partial<Draft["signers"][number]>) => set((v) => ({ ...v, signers: v.signers.map((y) => (y.key === key ? { ...y, ...x } : y)) }));
  const { profile, me } = useAccount();
  const Go = <button className="btn" disabled={!!busy} onClick={() => void next()}>{busy ? busy : step < 3 ? `다음: ${STEPS[step + 1]}` : "서명 요청 보내기"}</button>;
  return <div className={step === 2 ? "" : "nar"}>
    <div className="head">{step > 0 && <button className="ib" aria-label="이전 단계" onClick={() => go(step - 1)}><Icon name="back" /></button>}<h1 ref={head} tabIndex={-1}>{ASK[step]}</h1>{state && <span className={state === "저장 못 함" ? "s err" : "s mu"} role="status">{state}</span>}</div>
    <ol className="steps">{STEPS.map((n, i) => <li key={n} className={i <= step ? "on" : ""} aria-current={i === step ? "step" : undefined}><b>{i < step ? "✓" : i + 1}</b>{n}</li>)}</ol>
    {step === 0 && <div className="stack">
      {d.pages ? <div className="card row"><span className="art"><Icon name="tpl" /></span><div style={{ flex: 1, minWidth: 0 }}><h3 className="cut">{d.file_name}</h3><p className="s mu">{d.pages}쪽, {sizeText(d.file_size)}</p></div><button className="btn b2 sm" disabled={!!busy} onClick={() => pick.current?.click()}>바꾸기</button></div>
        : <><button className="drop" id="file" disabled={!!busy} onClick={() => pick.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void take(f.name, () => f.arrayBuffer(), f.size); }}><span className="art"><Icon name="up" /></span><h3>{busy || "계약서 PDF 올리기"}</h3><p className="s mu">20MB, 100쪽까지</p></button><button className="btn b2" disabled={!!busy} onClick={() => void take("홈페이지 유지보수 계약서 (예시).pdf", async () => { const r = await fetch("/sample-contract.pdf"); if (!r.ok) throw 0; return r.arrayBuffer(); })}>예시 계약서로 해 보기</button></>}
      {er("file")}<input ref={pick} type="file" accept="application/pdf,.pdf" hidden aria-label="계약서 PDF 고르기" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void take(f.name, () => f.arrayBuffer(), f.size); }} />
      <div className="f"><label htmlFor="ti">문서 이름</label><input className="in" {...bad("ti")} maxLength={100} value={d.title} placeholder="예: 홈페이지 유지보수 계약서" onChange={(e) => set((v) => ({ ...v, title: e.target.value }))} />{er("ti")}</div>
      <p className="note">올린 계약서는 나만 볼 수 있는 곳에 보관해요.</p></div>}
    {step === 1 && <div className="stack">
      {d.signers.map((x, i) => <div className="card stack" key={x.key} style={{ "--c": COLORS[i] } as React.CSSProperties}><div className="row btw"><div className="row"><span className="num1">{i + 1}</span><h2>{x.me ? "나" : x.role || "상대"}</h2></div>
        <div className="row" style={{ gap: 4 }}>{i > 0 && <button className="btn sm b3 up" onClick={() => set((v) => { const s = [...v.signers]; [s[i - 1], s[i]] = [s[i], s[i - 1]]; return { ...v, signers: s }; })}>위로</button>}{(x.me ? d.signers.length > 1 : d.signers.filter((y) => !y.me).length > 1) && <button className="btn sm b3" onClick={() => set((v) => dropPerson(v, x.key))}>{x.me ? "나는 빼기" : "빼기"}</button>}</div></div>
        {x.me ? <><p {...bad("n" + i)} tabIndex={-1}><b>{x.name || "이름 없음"}</b> <span className="mu s">{x.org}</span></p>{er("n" + i)}{(!x.name || !x.org) && <Link className="btn b2" href="/my">마이에서 이름과 회사 적기</Link>}{!me?.email && <div className="f"><label htmlFor={"e" + i}>완료본 받을 내 메일 (선택)</label><input className="in" {...bad("e" + i)} type="email" inputMode="email" autoCapitalize="none" maxLength={200} value={x.email} onChange={(e) => who(x.key, { email: e.target.value })} />{er("e" + i)}</div>}</>
          : <><div className="f"><label htmlFor={"n" + i}>이름</label><input className="in" {...bad("n" + i)} maxLength={30} autoComplete="off" value={x.name} onChange={(e) => who(x.key, { name: e.target.value })} />{er("n" + i)}</div><div className="f"><label htmlFor={"o" + i}>회사 (없으면 비워 두세요)</label><input className="in" id={"o" + i} maxLength={60} autoComplete="off" value={x.org} onChange={(e) => who(x.key, { org: e.target.value })} /></div><div className="f"><label htmlFor={"e" + i}>메일</label><input className="in" {...bad("e" + i)} type="email" inputMode="email" autoCapitalize="none" maxLength={200} autoComplete="off" placeholder="name@company.com" value={x.email} onChange={(e) => who(x.key, { email: e.target.value })} />{er("e" + i)}</div></>}</div>)}
      {d.signers.length < MAX.people && <button className="btn b2" onClick={() => set((v) => ({ ...v, signers: [...v.signers, person()] }))}>서명자 더하기</button>}
      {!d.signers.some((x) => x.me) && d.signers.length < MAX.people && <button className="btn b2" onClick={() => set((v) => ({ ...v, signers: [person({ me: true, name: profile.name, org: profile.company, email: me?.email ?? "" }), ...v.signers] }))}>나도 서명하기</button>}
      <div><p className="lb" style={{ marginBottom: 8 }}>서명 순서</p><div className="chips"><button className="chip" aria-pressed={d.ord === "seq"} onClick={() => set((v) => ({ ...v, ord: "seq" }))}>위에서부터 순서대로</button><button className="chip" aria-pressed={d.ord === "all"} onClick={() => set((v) => ({ ...v, ord: "all" }))}>동시에</button></div></div>
      <div className="f"><label htmlFor="cc">완료본만 받을 사람 메일 (선택)</label><input className="in" {...bad("cc")} type="email" inputMode="email" autoCapitalize="none" maxLength={200} autoComplete="off" value={d.cc} onChange={(e) => set((v) => ({ ...v, cc: e.target.value }))} />{er("cc")}</div></div>}
    {step === 2 && (sheet ? <Place d={d} set={set} sheet={sheet} err={err.fields} next={Go} /> : <div className="empty stack">{lost ? <><p>올린 계약서를 불러오지 못했어요.</p><button className="btn" onClick={() => location.reload()}>다시 불러오기</button><button className="btn b2" onClick={() => go(0)}>파일 다시 올리기</button></> : <p className="mu">계약서를 불러오고 있어요.</p>}</div>)}
    {step === 3 && <div className="stack">
      <div className="card"><dl className="dl"><dt>문서</dt><dd>{d.title}</dd><dt>서명자</dt><dd>{d.signers.map((x) => label(d.signers, x)).join(d.ord === "seq" ? " → " : ", ")}</dd><dt>서명 칸</dt><dd>{d.fields.length}개</dd>{d.cc && <><dt>참조</dt><dd style={{ overflowWrap: "anywhere" }}>{d.cc}</dd></>}</dl></div>
      <div><p className="lb" style={{ marginBottom: 8 }}>서명 기한: 보낸 날부터 {d.days}일</p><div className="chips">{DAYS.map((n) => <button key={n} className="chip" aria-pressed={d.days === n} onClick={() => set((v) => ({ ...v, days: n }))}>{n}일</button>)}</div><p className="s mu" style={{ marginTop: 8 }}>오늘 보내면 {dayText(koreaTime(d.days, 12))}까지예요.</p></div>
      <div className="f"><label htmlFor="ms">함께 보낼 말</label><textarea className="in" id="ms" maxLength={500} value={d.message} onChange={(e) => set((v) => ({ ...v, message: e.target.value }))} /></div>
      <label className="ck"><input type="checkbox" checked={d.remind} onChange={(e) => set((v) => ({ ...v, remind: e.target.checked }))} /><span>서명하지 않으면 링크 받은 날부터 2일, 5일째 아침 9시에 메일로 알림</span></label>
      <p className="note wa">{bond && <b>이 계약서에 보증 내용이 있는 것 같아요.<br /></b>}개인 보증이나 연대보증은 전자서명으로는 효력이 없을 수 있어요. 그 부분은 종이로 받아 주세요.</p>
      <p className="note">{d.ord === "seq" && d.signers[0].me ? "먼저 내가 서명하면, 다음 사람에게 메일로 링크가 가요." : d.ord === "seq" ? `${d.signers[0].name} 님부터 차례로 메일로 링크가 가요.` : "모두에게 메일로 링크가 가요."} 보낸 뒤에는 고칠 수 없어요.</p><button className="btn b2" disabled={!!busy} onClick={() => void save().then((bad) => (bad ? toast(bad) : setTpl(true)))}>서식으로 저장</button>{er("send")}</div>}
    {(step !== 2 || sheet) && <div className={step === 2 ? "foot flat" : "foot"}>{Go}</div>}
    {tpl && <SaveTemplate id={d.id} close={() => setTpl(false)} />}
  </div>;
}
function Send() {
  const a = useAccount(), id = useSearchParams().get("id"), { list, fail, who } = useDrafts(), made = useRef<Draft | null>(null), before = useRef<string | null>(null);
  const Top = <div className="head"><h1>보내기</h1></div>;
  if (a.step === "offline" || fail) return <div className="nar">{Top}<div className="empty stack"><p>서버와 연결이 안 돼서 계약서를 불러오지 못했어요.</p><button className="btn" onClick={() => void (a.step === "offline" ? load() : loadDrafts(who))}>다시 연결</button></div></div>;
  if (a.step === "out") return <div className="nar">{Top}<div className="stack"><div className="card tc"><Photo name="sign" alt="휴대폰 화면에 서명하는 손" soon /><div><h2>계약서를 보내 보세요</h2><p className="mu">로그인하면 계약서를 올리고 서명 칸을 놓을 수 있어요.</p><Link className="btn" href="/login">로그인</Link></div></div>{INTRO.map(([icon, t, s], i) => <div className="card row" key={t}><span className="art"><Icon name={icon} /></span><div><h3>{i + 1}. {t}</h3><p className="s mu">{s}</p></div></div>)}</div></div>;
  if (a.step === "wait" || !list) return <div className="nar">{Top}<div className="empty mu">불러오고 있어요.</div></div>;
  // 새 계약서를 저장해 주소에 번호가 붙어도 쓰던 화면을 그대로 둔다
  const mine = { name: a.profile.name, org: a.profile.company, email: a.me!.email }, found = list.find((x) => x.id === id && x.status === "draft");
  if (id && !found) return <div className="nar">{Top}<div className="empty stack"><p>찾는 계약서가 없어요. 지웠거나 이미 보낸 계약서예요.</p><Link className="btn" href="/docs">문서로 가기</Link></div></div>;
  if (!id && (!made.current || before.current)) made.current = blank(mine);
  before.current = id;
  const first = id && id !== made.current?.id ? { ...found!, signers: found!.signers.map((x) => (x.me ? { ...x, ...mine, email: mine.email || x.email } : x)) } : made.current!;
  return <Wizard key={first.id} first={first} />;
}
export default function PageSend() { return <Suspense><Send /></Suspense>; }
