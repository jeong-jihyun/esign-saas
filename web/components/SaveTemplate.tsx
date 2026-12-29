"use client";
import { useState } from "react";
import Link from "next/link";
import { rolesOf } from "@/lib/draft";
import { useDrafts } from "@/lib/drafts";
import { saveTpl } from "@/lib/templates";
import { Modal } from "./Modal";
/** 계약서 하나를 서식으로 저장하는 창. 이름과 메일 대신 역할만 담는다 */
export function SaveTemplate({ id, close }: { id: string; close: () => void }) {
  const { who, list } = useDrafts(), d = list?.find((x) => x.id === id), [title, setTitle] = useState(d?.title ?? ""), [roles, setRoles] = useState(() => rolesOf(d?.signers ?? [])), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState(false);
  if (!d) return null;
  const save = async () => { if (!title.trim() || roles.some((r) => !r.role.trim())) return setErr("서식 이름과 역할을 모두 적어 주세요"); setBusy(true); setErr(""); const bad = await saveTpl(who, d, title, roles.map((r) => ({ ...r, role: r.role.trim() }))).catch(() => "저장하지 못했어요. 인터넷 연결을 확인해 주세요"); setBusy(false); if (bad) return setErr(bad); setOk(true); };
  if (ok) return <Modal title="서식에 저장했어요" close={close}><p><b>{title.trim()}</b><br />아래 메뉴의 &lsquo;서식&rsquo;에서 언제든 다시 쓸 수 있어요.</p><Link className="btn" href="/templates">저장한 서식 보기</Link><button className="btn b2" onClick={close}>닫기</button></Modal>;
  return <Modal title="서식으로 저장" close={close}><p className="s mu">계약서 PDF와 서명 칸 자리를 저장해요. 다음에는 사람만 바꿔 보내면 돼요.</p>
    <div className="f"><label htmlFor="tt">서식 이름</label><input className="in" id="tt" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
    {roles.map((r, i) => !r.me && <div className="f" key={r.key}><label htmlFor={"tr" + i}>{i + 1}번 서명자 역할</label><input className="in" id={"tr" + i} maxLength={20} placeholder="예: 거래처, 직원" value={r.role} onChange={(e) => setRoles((v) => v.map((x) => (x.key === r.key ? { ...x, role: e.target.value } : x)))} /></div>)}
    <p className="note wa">상대의 이름과 메일은 저장하지 않아요. PDF에 적힌 내용은 그대로 남으니, 이름이나 금액이 비어 있는 계약서로 저장하는 것이 좋아요.</p>
    {err && <p className="err" role="alert">{err}</p>}<button className="btn" disabled={busy} onClick={() => void save()}>{busy ? "저장하는 중" : "서식으로 저장"}</button><button className="btn b2" onClick={close}>닫기</button></Modal>;
}
