"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/api";
import { dateText } from "@/lib/doc";
import { KINDS, type Row } from "@/lib/draft";
import { readFile } from "@/lib/drafts";
import { openPdf, type Sheet } from "@/lib/pdf";
import { Modal } from "./Modal";
import { Page } from "./Page";
/** 보낸 계약서 보기. 한 번 연 파일은 세 개까지 들고 있어 다시 내려받지 않는다 */
const kept = new Map<string, Promise<Sheet>>();
function open(d: Row): Promise<Sheet> {
  const old = kept.get(d.id); if (old) return old;
  const p = readFile(d).then((b) => { if (!b) throw new Error("파일 없음"); return openPdf(b); }); kept.set(d.id, p); p.catch(() => kept.delete(d.id));
  if (kept.size > 3) { const [k, v] = kept.entries().next().value!; kept.delete(k); void v.then((s) => s.doc.loadingTask.destroy(), () => {}); } return p;
}
function useSheet(d: Row, want: boolean) {
  const [s, setS] = useState<Sheet | null>(null), [bad, setBad] = useState(false), [n, setN] = useState(0);
  useEffect(() => { if (!want) return; let off = false; setBad(false); open(d).then((x) => { if (!off) setS(x); }, () => { if (!off) setBad(true); }); return () => { off = true; }; }, [d.id, want, n]); // eslint-disable-line
  return { s, bad, again: () => setN((x) => x + 1) };
}
type Sign = { no: number; at: string; sign: string };
/** 서명을 마친 사람의 서명 그림. 서버가 보낸 사람에게만 준다 */
function useSigns(d: Row, want: boolean) {
  const [list, setList] = useState<Sign[]>([]), n = d.sign_signers.filter((x) => x.step === "signed").length;
  useEffect(() => { if (!want || !n) return; let off = false; void call<{ signs: Sign[] }>({ a: "signs", id: d.id }).then((r) => { if (!off && r.ok) setList(r.signs); }); return () => { off = true; }; }, [d.id, want, n]);
  return list;
}
/** 보기만 하는 칸. 마친 칸은 적힌 그대로, 남은 칸은 누구를 기다리는지 보여 준다 */
const Fields = ({ d, p, signs, small }: { d: Row; p: number; signs: Sign[]; small?: boolean }) => <>{d.fields.filter((f) => f.p === p).map((f) => {
  const i = d.signers.findIndex((x) => x.key === f.s), who = d.signers[i], done = d.sign_signers.find((x) => x.no === i + 1)?.step === "signed", s = signs.find((x) => x.no === i + 1), at = { left: `${f.x}%`, top: `${f.y}%`, width: `${f.w}%`, height: `${f.h}%` } as React.CSSProperties;
  if (!done) return <div key={f.id} className="fd see" style={at}>{f.t === "sign" && !small ? `${who?.name ?? ""} 서명 전` : `${KINDS[f.t].name} 전`}</div>;
  return <div key={f.id} className="fd past" style={at}>{f.t === "check" ? "✓" : f.t === "name" ? who.name : !s ? "" : f.t === "date" ? dateText(new Date(s.at)) : <img src={s.sign} alt={`${who.name} 서명`} />}</div>;
})}</>;
const WIDE = "(min-width:1340px)";
/** PC에서 문서 옆에 보이는 '서명하는 쪽' */
export function Thumb({ d, open }: { d: Row; open: () => void }) {
  const [wide, setWide] = useState(false); useEffect(() => { const m = matchMedia(WIDE), f = () => setWide(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const { s, bad, again } = useSheet(d, wide), signs = useSigns(d, wide), now = d.sign_signers.filter((x) => x.step !== "signed").sort((a, b) => a.no - b.no)[0], key = now && d.signers[now.no - 1]?.key, p = Math.min((d.fields.find((f) => f.s === key) ?? d.fields[0])?.p ?? 0, d.pages - 1);
  return <aside className="pv">{wide && <><p className="s mu">서명하는 쪽 ({p + 1}/{d.pages})</p>{s ? <button className="thumb" aria-label="계약서 크게 보기" onClick={open}><Page sheet={s} p={p}><Fields d={d} p={p} signs={signs} small /></Page></button> : bad ? <button className="btn b2 sm" onClick={again}>다시 불러오기</button> : <p className="empty s mu">불러오는 중</p>}</>}</aside>;
}
export function Contract({ d, close }: { d: Row; close: () => void }) {
  const { s, bad, again } = useSheet(d, true), signs = useSigns(d, true), left = d.sign_signers.filter((x) => x.step !== "signed").sort((a, b) => a.no - b.no);
  return <Modal title={d.title} close={close} wide><p className="note">보기 전용 화면이에요. {left.length ? (d.status === "going" && new Date(d.due_at!) > new Date() ? `${left.map((x) => `${x.name}${x.me ? "(나)" : ""}`).join(", ")} 님의 서명을 기다리고 있어요.` : `${left.map((x) => x.name).join(", ")} 님은 서명하지 않았어요.`) : "모두 서명했어요."}</p>
    {s ? s.ratios.map((_, p) => <div key={p}><Page sheet={s} p={p} lazy><Fields d={d} p={p} signs={signs} /></Page><p className="s mu num" style={{ textAlign: "center", marginTop: 6 }}>{p + 1} / {s.pages}</p></div>) : bad ? <div className="empty stack"><p>계약서를 불러오지 못했어요.</p><button className="btn" onClick={again}>다시 불러오기</button></div> : <p className="empty mu">계약서를 불러오고 있어요.</p>}
    <div className="stick"><button className="btn b2" onClick={close}>닫기</button></div></Modal>;
}
