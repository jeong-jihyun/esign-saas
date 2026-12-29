"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { COLORS, KINDS, label, sizeText, type Draft, type Kind } from "@/lib/draft";
import { dropDraft } from "@/lib/drafts";
import { Icon } from "./icons";
import { Modal } from "./Modal";
import { SaveTemplate } from "./SaveTemplate";
import { toast } from "./Shell";
const wrap = { overflowWrap: "anywhere" } as const;
/** 작성 중인 계약서 하나 */
export function DraftDetail({ d }: { d: Draft }) {
  const [ask, setAsk] = useState(false), [tpl, setTpl] = useState(false), [busy, setBusy] = useState(false), router = useRouter();
  const drop = async () => { setBusy(true); const ok = await dropDraft(d).catch(() => false); setBusy(false); setAsk(false); toast(ok ? "계약서를 지웠어요" : "지우지 못했어요. 잠시 뒤 다시 해 주세요"); if (ok) router.replace("/docs"); };
  return <>
    <div className="head"><Link className="ib" href="/docs" aria-label="목록으로"><Icon name="back" /></Link><h1>{d.title}</h1></div>
    <div className="row" style={{ marginBottom: 18 }}><span className="tag t-no">작성 중</span></div>
    <ol className="tl">{d.signers.map((x, i) => { const own = d.fields.filter((f) => f.s === x.key), n = (k: Kind) => own.filter((f) => f.t === k).length; return <li key={x.key} style={{ "--c": COLORS[i] } as React.CSSProperties}><span className="pt">{i + 1}</span><h3>{label(d.signers, x)} <span className="mu s">{x.org}</span></h3><p className="s mu">{own.length ? (Object.keys(KINDS) as Kind[]).filter(n).map((k) => `${KINDS[k].name} ${n(k)}칸`).join(", ") : "아직 놓은 칸이 없어요"}</p></li>; })}</ol>
    <hr /><dl className="dl"><dt>파일</dt><dd style={wrap}>{d.file_name}<br /><span className="s mu">{d.pages}쪽, {sizeText(d.file_size)}</span></dd><dt>서명 기한</dt><dd>보낸 날부터 {d.days}일</dd><dt>서명 순서</dt><dd>{d.ord === "seq" ? "순서대로" : "동시에"}</dd><dt>참조</dt><dd style={wrap}>{d.cc || "없음"}</dd></dl>
    <div className="acts"><Link className="btn" href={`/send?id=${d.id}`}>이어서 작성하기</Link>{d.fields.length > 0 && <button className="btn b2" onClick={() => setTpl(true)}>서식으로 저장</button>}<button className="btn b3" onClick={() => setAsk(true)}>지우기</button></div>
    {tpl && <SaveTemplate id={d.id} close={() => setTpl(false)} />}
    {ask && <Modal title="이 계약서를 지울까요?" close={() => setAsk(false)}><p>올린 PDF와 서명 칸이 바로 지워지고 되돌릴 수 없어요.</p><button className="btn red" disabled={busy} onClick={() => void drop()}>{busy ? "지우는 중" : "지우기"}</button><button className="btn b2" onClick={() => setAsk(false)}>그대로 두기</button></Modal>}
  </>;
}
