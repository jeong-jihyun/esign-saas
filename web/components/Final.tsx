"use client";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/api";
import type { Doc } from "@/lib/doc";
import { loadDrafts, useDrafts } from "@/lib/drafts";
import { Modal } from "./Modal";
import { toast } from "./Shell";
/** 완료본 받기, 지문, 받은 파일이 그대로인지 확인 */
export function Final({ d }: { d: Doc }) {
  const { who } = useDrafts(), f = d.final, [busy, setBusy] = useState(""), [err, setErr] = useState(""), [open, setOpen] = useState(false), [same, setSame] = useState<boolean | null>(null), pick = useRef<HTMLInputElement>(null);
  const make = async () => { setErr(""); setBusy("make"); const r = await call<{ state: string }>({ a: "seal", id: d.id }); setBusy(""); if (!r.ok) setErr(r.msg); void loadDrafts(who); };
  // 마지막 서명 뒤 만드는 데 몇 초 걸린다. 다 될 때까지 다시 본다
  useEffect(() => { if (f) return; let n = 0; const t = setInterval(() => { if (++n > 24) clearInterval(t); else if (n % 3 === 2) void make(); else void loadDrafts(who); }, 4000); return () => clearInterval(t); }, [!f, who]); // eslint-disable-line react-hooks/exhaustive-deps
  const get = async () => { setErr(""); setBusy("get"); const r = await call<{ url: string }>({ a: "final", id: d.id }); setBusy(""); if (r.ok) location.href = r.url; else setErr(r.msg); };
  const again = async () => { setErr(""); setBusy("mail"); const r = await call({ a: "copies", id: d.id }); setBusy(""); void loadDrafts(who); if (r.ok) toast("완료본을 메일로 다시 보냈어요"); else setErr(r.msg); };
  const check = async (x?: File) => { if (!x) return; const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await x.arrayBuffer()))].map((b) => b.toString(16).padStart(2, "0")).join(""); setSame(h === f!.final); };
  if (!f) return <div className="card stack" style={{ marginTop: 18 }}><h2>완료본 PDF</h2><p className="mu" role="status">{err || (busy ? "완료본을 만들고 있어요." : "완료본을 만들고 있어요. 몇 초 걸려요.")}</p>{err && <button className="btn" disabled={!!busy} onClick={() => void make()}>다시 만들기</button>}</div>;
  return <div className="card stack" style={{ marginTop: 18 }}><h2>완료본 PDF</h2><p className="s mu">서명한 계약서 끝에 감사 기록이 붙어 있어요.</p>
    <button className="btn" disabled={!!busy} onClick={() => void get()}>{busy === "get" ? "여는 중" : "완료본 받기"}</button><button className="btn b2" onClick={() => { setSame(null); setOpen(true); }}>파일이 그대로인지 확인</button>
    {f.copies.length > 0 && <><ul className="copies">{f.copies.map((c) => <li key={c.email}><b>{c.name}</b> <span className="mu s any">{c.email}</span><br /><span className={c.ok === false ? "s err" : "s mu"}>{c.ok === false ? "메일이 안 갔어요" : c.got ? "내려받았어요" : c.ok ? "메일로 보냈어요" : "보내는 중이에요"}</span></li>)}</ul><button className="btn b3 calm" disabled={!!busy} onClick={() => void again()}>{busy === "mail" ? "보내는 중" : "완료본 메일 다시 보내기"}</button></>}
    {err && <p className="err" role="alert">{err}</p>}
    {open && <Modal title="파일이 그대로인지 확인" close={() => setOpen(false)}><p className="mu">가지고 있는 완료본 PDF를 고르면, 만든 뒤에 한 글자라도 바뀌었는지 알려 드려요. 파일은 이 기기에서만 읽어요.</p><button className="btn" onClick={() => pick.current?.click()}>PDF 고르기</button><input ref={pick} type="file" accept="application/pdf,.pdf" hidden aria-label="확인할 PDF" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; void check(x); }} />
      {same !== null && <p className={same ? "note" : "note wa"} role="status"><b>{same ? "✓ 완료본과 똑같은 파일이에요" : "완료본과 다른 파일이에요"}</b>{!same && <><br />바뀌었거나, 원본 계약서를 골랐을 수 있어요.</>}</p>}
      <details><summary>문서 지문(SHA-256) 보기</summary><dl className="hash"><dt>보낸 원본</dt><dd>{f.file}</dd><dt>서명본</dt><dd>{f.body}</dd><dt>최종 완료본</dt><dd>{f.final}</dd></dl></details><button className="btn b2" onClick={() => setOpen(false)}>닫기</button></Modal>}
  </div>;
}
