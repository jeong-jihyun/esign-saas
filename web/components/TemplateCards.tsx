"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { load, useAccount } from "@/lib/account";
import type { Tpl } from "@/lib/draft";
import { useDrafts } from "@/lib/drafts";
import { TEMPLATES } from "@/lib/sample";
import { dropTpl, loadTpls, renameTpl, startTpl, useTpls } from "@/lib/templates";
import { Photo, type PhotoName } from "./art";
import { Modal } from "./Modal";
import { toast } from "./Shell";
const PIC: [PhotoName, string][] = [["service", "서류를 보며 이야기하는 두 사람"], ["nda", "회의실에서 악수하는 두 사람"], ["work", "새 직원을 맞이하는 카페 사장님"]];
/** 제목에 맞는 사진. 모르면 순서대로 */
const pic = (t: string, i: number) => PIC[/비밀|NDA/i.test(t) ? 1 : /근로|직원|고용|알바/.test(t) ? 2 : /용역|공급|유지보수/.test(t) ? 0 : i % 3];
export const TemplateCards = () => <div className="g3">{TEMPLATES.map((t, i) => <div className="card tc" key={t.title}><Photo name={PIC[i][0]} alt={PIC[i][1]} /><div><h3>{t.title}</h3><p className="s mu">{t.roles}</p></div></div>)}</div>;

function Card({ t, i, plain }: { t: Tpl; i: number; plain?: boolean }) {
  const router = useRouter(), { profile, me } = useAccount(), { list } = useDrafts(), [busy, setBusy] = useState(false), [open, setOpen] = useState(false), [name, setName] = useState(t.title), [sure, setSure] = useState(false), [p, alt] = pic(t.title, i);
  const start = async () => { setBusy(true); const r = await startTpl(t, { name: profile.name, org: profile.company, email: me!.email }).catch(() => ({ id: "", err: "잠시 문제가 생겼어요. 조금 뒤 다시 해 주세요" })); if (r.err) { setBusy(false); return toast(r.err); } router.push(`/send?id=${r.id}`); };
  const rename = async () => { if (!name.trim()) return; setBusy(true); const ok = await renameTpl(t, name.trim()).catch(() => false); setBusy(false); toast(ok ? "이름을 바꿨어요" : "저장하지 못했어요. 인터넷 연결을 확인해 주세요"); if (ok) setOpen(false); };
  const drop = async () => { setBusy(true); const ok = await dropTpl(t).catch(() => false); setBusy(false); toast(ok ? "서식을 지웠어요" : "지우지 못했어요. 잠시 뒤 다시 해 주세요"); };
  return <div className="card tc"><Photo name={p} alt={alt} /><div><div><h3>{t.title}</h3><p className="s mu">{t.roles.map((r) => r.role).join(", ")}</p></div><p><span className="tag t-in num">{t.used ? `${t.used}번 씀` : "새 서식"}</span></p>
    <button className="btn" disabled={busy || !list} onClick={() => void start()}>{busy && !open ? "준비하는 중" : "이 서식으로 보내기"}</button>{!plain && <button className="btn b2" disabled={busy} onClick={() => { setName(t.title); setSure(false); setOpen(true); }}>이름 바꾸기, 지우기</button>}</div>
    {open && <Modal title={sure ? "이 서식을 지울까요?" : "서식 고치기"} close={() => setOpen(false)}>{sure ? <><p>서식만 지워져요. 이 서식으로 보낸 계약서는 그대로예요.</p><button className="btn red" disabled={busy} onClick={() => void drop()}>{busy ? "지우는 중" : "지우기"}</button><button className="btn b2" onClick={() => setSure(false)}>그대로 두기</button></>
      : <><div className="f"><label htmlFor="tn">서식 이름</label><input className="in" id="tn" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></div><button className="btn" disabled={busy || !name.trim() || name.trim() === t.title} onClick={() => void rename()}>이름 저장</button><button className="btn b3" onClick={() => setSure(true)}>서식 지우기</button><button className="btn b2" onClick={() => setOpen(false)}>닫기</button></>}</Modal>}
  </div>;
}
/** 내 서식. top이면 홈에서 많이 쓴 세 개만 */
export function MyTemplates({ top }: { top?: boolean }) {
  const a = useAccount(), { list, fail, who } = useTpls();
  if (top) return list?.length ? <section className="sec"><div className="row btw"><h2>자주 쓰는 서식</h2><Link className="btn sm" href="/templates">전체 보기</Link></div><div className="g3">{[...list].sort((x, y) => y.used - x.used).slice(0, 3).map((t, i) => <Card key={t.id} t={t} i={i} plain />)}</div></section> : null;
  if (a.step === "offline" || fail) return <div className="empty stack"><p>서버와 연결이 안 돼서 서식을 불러오지 못했어요.</p><button className="btn" onClick={() => void (a.step === "offline" ? load() : loadTpls(who))}>다시 연결</button></div>;
  if (a.step === "out") return <><p className="note">아래는 예시예요. 로그인하면 내 계약서를 서식으로 저장할 수 있어요.</p><TemplateCards /></>;
  if (!list) return <div className="empty mu">불러오고 있어요.</div>;
  if (!list.length) return <div className="card tc wide"><Photo name="service" alt="서류를 보며 이야기하는 두 사람" /><div><h3>아직 저장한 서식이 없어요</h3><p className="mu">계약서를 올려 서명 칸을 놓은 뒤, 마지막 확인 화면이나 문서 화면에서 &lsquo;서식으로 저장&rsquo;을 눌러 주세요.</p><Link className="btn" href="/send">계약서 올리기</Link><Link className="btn b2" href="/docs">내 문서에서 고르기</Link></div></div>;
  return <div className="g3">{list.map((t, i) => <Card key={t.id} t={t} i={i} />)}</div>;
}
