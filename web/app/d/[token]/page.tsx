"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { call } from "@/lib/api";
import { dayText } from "@/lib/doc";
import { sizeText } from "@/lib/draft";
type Info = { state: "open" | "old" | "none"; title: string; from: { name: string; org: string }; until: string; size: number };
/** 메일로 받은 완료본 내려받기 링크(30일) */
export default function Get() {
  const { token } = useParams<{ token: string }>(), [i, setI] = useState<Info | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [n, setN] = useState(0);
  useEffect(() => { setErr(""); void call<Info>({ a: "info", copy: token }, "guest").then((r) => (r.ok ? setI(r) : setErr(r.msg))); }, [token, n]);
  const get = async () => { setBusy(true); setErr(""); const r = await call<Info & { url: string }>({ a: "get", copy: token }, "guest"); setBusy(false); if (r.ok && r.url) location.href = r.url; else setErr(r.ok ? "내려받을 수 있는 기간이 지났어요" : r.msg); };
  if (!i) return <div className="nar"><div className="empty stack"><p role="status">{err || "완료본을 찾고 있어요."}</p>{err && <button className="btn" onClick={() => setN(n + 1)}>다시 불러오기</button>}</div></div>;
  if (i.state !== "open") return <div className="nar"><div className="empty stack"><h1>{i.state === "old" ? "내려받을 수 있는 기간이 지났어요" : "열 수 없는 링크예요"}</h1><p className="mu">{i.state === "old" ? `보낸 사람(${i.from.org || i.from.name})에게 완료본을 다시 보내 달라고 해 주세요.` : "주소가 잘렸거나 지워진 계약서예요. 메일의 버튼을 다시 눌러 주세요."}</p></div></div>;
  return <div className="nar stack"><div className="tcenter"><div className="seal" aria-hidden="true">완료</div></div><h1 style={{ textAlign: "center" }}>계약이 완료됐어요</h1>
    <div className="card"><dl className="dl"><dt>문서</dt><dd className="any">{i.title}</dd><dt>보낸 사람</dt><dd>{[i.from.org, i.from.name].filter(Boolean).join(" ")}</dd><dt>파일</dt><dd>PDF, {sizeText(i.size)}</dd></dl></div>
    <button className="btn" disabled={busy} onClick={() => void get()}>{busy ? "여는 중" : "완료본 PDF 받기"}</button>{err && <p className="err" role="alert">{err}</p>}
    <p className="note">{dayText(new Date(i.until))}까지 받을 수 있어요. 지금 저장해 두세요.</p></div>;
}
