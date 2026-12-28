"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { DocCard } from "@/components/DocCard";
import { Icon } from "@/components/icons";
import { Photo } from "@/components/art";
import { find, inFilter, type Filter } from "@/lib/doc";
import { useDocs } from "@/lib/docs";
import { loadDrafts, useDrafts } from "@/lib/drafts";
import { Detail } from "@/components/Detail";
import { DraftDetail } from "@/components/DraftDetail";

const TABS: [Filter, string][] = [["draft", "작성 중"], ["going", "서명 중"], ["done", "완료"], ["stopped", "거절·만료·취소"]];
function Docs() {
  const { docs, sample, ready, fail } = useDocs(), { list: drafts, who } = useDrafts(), id = useSearchParams().get("id"), router = useRouter(), open = docs.find((d) => d.id === id);
  const [tab, setTab] = useState<Filter | null>(null), [q, setQ] = useState("");
  const f = tab ?? (open ? TABS.find(([k]) => inFilter(open, k))![0] : sample || docs.some((d) => d.status === "going") ? "going" : docs.some((d) => d.status === "draft") ? "draft" : "done"), tabs = sample ? TABS.slice(1) : TABS, list = find(docs, f, q), shown = open ?? list[0];
  if (fail) return <div className="nar"><div className="head"><h1>문서</h1></div><div className="empty stack"><p>계약서를 불러오지 못했어요.</p><button className="btn" onClick={() => void loadDrafts(who)}>다시 연결</button></div></div>;
  if (!ready) return <><div className="head"><h1>문서</h1></div><div className="empty mu">불러오고 있어요.</div></>;
  if (!docs.length) return <div className="nar"><div className="head"><h1>문서</h1></div><div className="card tc"><Photo name="done" alt="휴대폰을 보며 기뻐하는 사람" soon /><div><h3>아직 보낸 계약서가 없어요</h3><p className="mu">계약서를 보내면 누가 서명했는지 여기에서 볼 수 있어요.</p><Link className="btn" href="/send">계약서 올리기</Link></div></div></div>;
  return <div className={open ? "md open" : "md"}>
    <div className="list"><div className="head"><h1>문서</h1>{sample && <span className="tag t-in">예시</span>}</div><div className="stack">
      <input className="in" type="search" placeholder="문서 이름이나 상대 이름" aria-label="문서 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">{tabs.map(([k, n]) => <button key={k} className="chip" aria-pressed={f === k} onClick={() => { setTab(k); if (open) router.replace("/docs", { scroll: false }); }}>{n} {docs.filter((d) => inFilter(d, k)).length}</button>)}</div>
      {list.map((d) => <DocCard key={d.id} d={d} on={d.id === shown?.id} />)}{!list.length && <div className="empty mu">찾는 문서가 없어요.</div>}
    </div></div>
    <div className="pane">{shown ? (shown.status === "draft" ? <DraftDetail key={shown.id} d={drafts!.find((x) => x.id === shown.id)!} /> : <Detail key={shown.id} d={shown} live={!sample} />) : <div className="empty mu">문서를 고르면 진행 상황이 보여요.</div>}</div>
  </div>;
}
export default function Page() { return <Suspense><Docs /></Suspense>; }
