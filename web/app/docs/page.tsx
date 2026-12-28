"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { DocCard, Tag } from "@/components/DocCard";
import { Icon } from "@/components/icons";
import { Photo } from "@/components/art";
import { Modal } from "@/components/Modal";
import { dayText, dueBadge, find, inFilter, timeText, turn, type Doc, type Filter } from "@/lib/doc";
import { useDocs } from "@/lib/docs";
import { loadDrafts, useDrafts } from "@/lib/drafts";
import { DraftDetail } from "@/components/DraftDetail";

const TABS: [Filter, string][] = [["draft", "작성 중"], ["going", "서명 중"], ["done", "완료"], ["stopped", "거절·만료·취소"]];
function Detail({ d }: { d: Doc }) {
  const [log, setLog] = useState(false), now = turn(d), due = dueBadge(d);
  return <>
    <div className="head"><Link className="ib" href="/docs" aria-label="목록으로"><Icon name="back" /></Link><h1>{d.title}</h1></div>
    <div className="row" style={{ marginBottom: 18 }}><Tag d={d} />{due && <b className="s num">{due}</b>}</div>
    {d.why && <p className="note wa" style={{ marginBottom: 18 }}><b>거절 이유</b><br />{d.why}</p>}
    <ol className="tl">{d.signers.map((x, i) => { const on = now.includes(x), c = x.step === "signed" ? "done" : x.step === "declined" ? "bad" : on ? "now" : ""; return <li key={i} className={c}><span className="pt">{c === "done" ? "✓" : c === "bad" ? "!" : i + 1}</span><h3>{x.name} <span className="mu s">{x.org}</span></h3><p className="s mu num">{x.step === "signed" ? `${timeText(x.at!)} 서명` : x.step === "declined" ? `${timeText(x.at!)} 거절` : x.step === "viewed" ? `${timeText(x.at!)} 열어 봄, 서명 기다림` : on ? (x.me ? "내가 서명할 차례예요" : "링크를 보냈고, 아직 열지 않았어요") : d.status === "going" ? "앞사람이 서명하면 링크가 가요" : "서명하지 않음"}</p></li>; })}</ol>
    <hr /><dl className="dl"><dt>서명 기한</dt><dd>{dayText(d.due)} 자정 전까지</dd><dt>서명 순서</dt><dd>{d.order === "seq" ? "순서대로" : "동시에"}</dd><dt>참조</dt><dd>{d.cc || "없음"}</dd></dl>
    <div className="acts"><button className="btn b2" onClick={() => setLog(true)}>감사 기록</button></div>
    {log && <Modal title="감사 기록" close={() => setLog(false)}><p className="s mu">언제 누가 무엇을 했는지 서비스가 기록한 내용이에요. 한국 시간 기준이에요.</p><table><tbody>{d.log.map((l, i) => <tr key={i}><td><b>{l.what}</b></td><td>{l.who}{l.more && <><br /><span className="s mu">{l.more}</span></>}</td><td className="num s" style={{ textAlign: "right" }}>{timeText(l.at)}</td></tr>)}</tbody></table><form method="dialog"><button className="btn b2">닫기</button></form></Modal>}
  </>;
}
function Docs() {
  const { docs, sample, ready, fail } = useDocs(), { list: drafts, who } = useDrafts(), id = useSearchParams().get("id"), router = useRouter(), open = docs.find((d) => d.id === id);
  const [tab, setTab] = useState<Filter | null>(null), [q, setQ] = useState("");
  const f = tab ?? (open ? TABS.find(([k]) => inFilter(open, k))![0] : sample ? "going" : "draft"), tabs = sample ? TABS.slice(1) : TABS, list = find(docs, f, q), shown = open ?? list[0];
  if (fail) return <div className="nar"><div className="head"><h1>문서</h1></div><div className="empty stack"><p>계약서를 불러오지 못했어요.</p><button className="btn" onClick={() => void loadDrafts(who)}>다시 연결</button></div></div>;
  if (!ready) return <><div className="head"><h1>문서</h1></div><div className="empty mu">불러오고 있어요.</div></>;
  if (!docs.length) return <div className="nar"><div className="head"><h1>문서</h1></div><div className="card tc"><Photo name="done" alt="휴대폰을 보며 기뻐하는 사람" soon /><div><h3>아직 보낸 계약서가 없어요</h3><p className="mu">계약서를 보내면 누가 서명했는지 여기에서 볼 수 있어요.</p><Link className="btn" href="/send">계약서 올리기</Link></div></div></div>;
  return <div className={open ? "md open" : "md"}>
    <div className="list"><div className="head"><h1>문서</h1>{sample && <span className="tag t-in">예시</span>}</div><div className="stack">
      <input className="in" type="search" placeholder="문서 이름이나 상대 이름" aria-label="문서 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">{tabs.map(([k, n]) => <button key={k} className="chip" aria-pressed={f === k} onClick={() => { setTab(k); if (open) router.replace("/docs", { scroll: false }); }}>{n} {docs.filter((d) => inFilter(d, k)).length}</button>)}</div>
      {list.map((d) => <DocCard key={d.id} d={d} on={d.id === shown?.id} />)}{!list.length && <div className="empty mu">찾는 문서가 없어요.</div>}
    </div></div>
    <div className="pane">{shown ? (shown.status === "draft" ? <DraftDetail key={shown.id} d={drafts!.find((x) => x.id === shown.id)!} /> : <Detail key={shown.id} d={shown} />) : <div className="empty mu">문서를 고르면 진행 상황이 보여요.</div>}</div>
  </div>;
}
export default function Page() { return <Suspense><Docs /></Suspense>; }
