"use client";
import { useEffect, useState } from "react";
import { COLORS, KINDS, label, type Row } from "@/lib/draft";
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
/** 칸 자리. 서명을 마친 사람의 칸에는 표시를 단다. 서명 그림은 완료본에만 있다 */
const Fields = ({ d, p }: { d: Row; p: number }) => <>{d.fields.filter((f) => f.p === p).map((f) => { const i = d.signers.findIndex((x) => x.key === f.s), done = d.sign_signers.find((x) => x.no === i + 1)?.step === "signed"; return <div key={f.id} className={done ? "fd see ok" : "fd see"} style={{ "--c": COLORS[i], left: `${f.x}%`, top: `${f.y}%`, width: `${f.w}%`, height: `${f.h}%` } as React.CSSProperties}>{done ? "✓ " : ""}{f.t === "check" ? i + 1 : `${i + 1} ${KINDS[f.t].name}`}</div>; })}</>;
const WIDE = "(min-width:1340px)";
/** PC에서 문서 옆에 보이는 '서명하는 쪽' */
export function Thumb({ d, open }: { d: Row; open: () => void }) {
  const [wide, setWide] = useState(false); useEffect(() => { const m = matchMedia(WIDE), f = () => setWide(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const { s, bad, again } = useSheet(d, wide), now = d.sign_signers.filter((x) => x.step !== "signed").sort((a, b) => a.no - b.no)[0], key = now && d.signers[now.no - 1]?.key, p = Math.min((d.fields.find((f) => f.s === key) ?? d.fields[0])?.p ?? 0, d.pages - 1);
  return <aside className="pv">{wide && <><p className="s mu">서명하는 쪽 ({p + 1}/{d.pages})</p>{s ? <button className="thumb" aria-label="계약서 크게 보기" onClick={open}><Page sheet={s} p={p}><Fields d={d} p={p} /></Page></button> : bad ? <button className="btn b2 sm" onClick={again}>다시 불러오기</button> : <p className="empty s mu">불러오는 중</p>}</>}</aside>;
}
export function Contract({ d, close }: { d: Row; close: () => void }) {
  const { s, bad, again } = useSheet(d, true);
  return <Modal title={d.title} close={close} wide><p className="s mu">{d.signers.map((x, i) => `${i + 1} ${label(d.signers, x)}`).join(", ")}{d.sealed_at ? ". 서명이 들어간 계약서는 완료본에 있어요." : ""}</p>
    {s ? s.ratios.map((_, p) => <div key={p}><Page sheet={s} p={p} lazy><Fields d={d} p={p} /></Page><p className="s mu num" style={{ textAlign: "center", marginTop: 6 }}>{p + 1} / {s.pages}</p></div>) : bad ? <div className="empty stack"><p>계약서를 불러오지 못했어요.</p><button className="btn" onClick={again}>다시 불러오기</button></div> : <p className="empty mu">계약서를 불러오고 있어요.</p>}
    <div className="stick"><button className="btn b2" onClick={close}>닫기</button></div></Modal>;
}
