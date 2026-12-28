"use client";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { Modal } from "@/components/Modal";
import { Pad } from "@/components/Pad";
import { toast } from "@/components/Shell";
import { load, saveProfile, signOut, useAccount } from "@/lib/account";
import { eraseAll } from "@/lib/drafts";

const FAIL = "저장하지 못했어요. 인터넷 연결을 확인해 주세요";
export default function My() {
  const { step, me, profile: p } = useAccount();
  const [name, setName] = useState(""), [company, setCompany] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [box, setBox] = useState<"" | "pad" | "erase">("");
  useEffect(() => { setName(p.name); setCompany(p.company); }, [p.name, p.company]);
  const save = async (e: FormEvent) => { e.preventDefault(); if (!name.trim() || !company.trim()) return setErr("이름과 회사를 모두 적어 주세요. 회사가 없으면 이름을 한 번 더 적어도 돼요."); setErr(""); setBusy(true); const ok = await saveProfile({ name: name.trim(), company: company.trim() }).catch(() => false); setBusy(false); toast(ok ? "저장했어요" : FAIL); };
  const sign = async (signature: string | null) => { setBox(""); toast(await saveProfile({ signature }).catch(() => false) ? (signature ? "서명을 저장했어요" : "서명을 지웠어요") : FAIL); };
  const erase = async () => { setBox(""); toast(await eraseAll(me!.id).catch(() => false) ? "저장한 내용을 지웠어요" : "지우지 못했어요. 잠시 뒤 다시 해 주세요"); };
  if (step === "wait") return <div className="nar"><div className="head"><h1>마이</h1></div><div className="empty mu">불러오고 있어요.</div></div>;
  if (step === "offline") return <div className="nar"><div className="head"><h1>마이</h1></div><div className="empty stack"><p>서버와 연결이 안 돼서 내 정보를 보여 드리지 못해요.</p><button className="btn" onClick={() => void load()}>다시 연결</button></div></div>;
  if (step === "out") return <div className="nar"><div className="head"><h1>마이</h1></div><div className="card stack"><h2>로그인하면 할 수 있어요</h2><p className="mu">회사 이름과 내 서명을 저장해 두고 폰과 PC에서 똑같이 써요.</p><Link className="btn" href="/login">로그인</Link><Link className="btn b2" href="/privacy">저장하는 정보 보기</Link></div></div>;
  return <div className="nar"><div className="head"><h1>마이</h1></div><div className="stack">
    <form className="card stack" onSubmit={save} noValidate><h2>보내는 사람</h2><p className="s mu">서명 요청을 받는 사람에게 이렇게 보여요.</p>
      <div className="f"><label htmlFor="nm">이름</label><input className="in" id="nm" maxLength={30} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="f"><label htmlFor="co">회사</label><input className="in" id="co" maxLength={60} autoComplete="organization" placeholder="예: 주식회사 다온" value={company} onChange={(e) => setCompany(e.target.value)} /></div>
      {err && <p className="err" role="alert">{err}</p>}<button className="btn" disabled={busy || (name.trim() === p.name && company.trim() === p.company)}>{busy ? "저장하는 중" : "저장"}</button></form>
    <section className="card stack"><h2>내 서명</h2><p className="s mu">한 번 저장하면 내 차례마다 다시 그리지 않아요.</p><div className="sigbox">{p.signature ? <img src={p.signature} alt="저장된 내 서명" /> : <span className="mu">아직 만든 서명이 없어요</span>}</div><button className={p.signature ? "btn b2" : "btn"} onClick={() => setBox("pad")}>{p.signature ? "다시 만들기" : "서명 만들기"}</button>{p.signature && <button className="btn b3" onClick={() => void sign(null)}>서명 지우기</button>}</section>
    <section className="card stack"><h2>내 계정</h2><dl className="dl"><dt>로그인</dt><dd>{me?.via || "소셜"}</dd><dt>메일</dt><dd>{me?.email || "받지 않음"}</dd></dl><button className="btn b2" onClick={() => void signOut().then(() => toast("로그아웃했어요"))}>로그아웃</button><Link className="btn b2" href="/privacy">저장하는 정보 보기</Link><button className="btn b3" onClick={() => setBox("erase")}>저장한 내용 지우기</button></section>
    {box === "pad" && <Pad name={p.name} close={() => setBox("")} done={(s) => void sign(s)} />}
    {box === "erase" && <Modal title="저장한 내용을 지울까요?" close={() => setBox("")}><p>이름, 회사, 내 서명과 작성 중인 계약서가 바로 지워지고 되돌릴 수 없어요. 로그인 계정은 그대로예요.</p><button className="btn red" onClick={() => void erase()}>지우기</button><button className="btn b2" onClick={() => setBox("")}>그대로 두기</button></Modal>}
  </div></div>;
}
