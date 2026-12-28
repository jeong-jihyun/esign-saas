"use client";
import { useEffect, useState } from "react";
import type { Provider } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Photo } from "@/components/art";
import { load, sb, startAccount, useAccount } from "@/lib/account";

const SOCIAL: [string, string, string][] = [["kakao", "kakao", "카카오로 로그인"], ["custom:naver", "naver", "네이버로 로그인"], ["google", "google", "Google로 로그인"]];
export default function Login() {
  const a = useAccount(), router = useRouter(), [busy, setBusy] = useState(""), [err, setErr] = useState("");
  useEffect(() => {
    const why = new URLSearchParams(location.search).get("error") ?? new URLSearchParams(location.hash.slice(1)).get("error"); // 취소하거나 실패하면 주소에 까닭이 붙어 돌아온다
    void startAccount(true);
    if (why) { setErr(why === "access_denied" ? "로그인을 취소했어요. 다시 하려면 아래에서 골라 주세요." : "로그인을 마치지 못했어요. 다시 하거나 다른 방법을 골라 주세요."); history.replaceState(null, "", "/login"); }
    const back = (e: PageTransitionEvent) => { if (e.persisted) setBusy(""); };
    addEventListener("pageshow", back); return () => removeEventListener("pageshow", back);
  }, []);
  useEffect(() => { if (a.step !== "in") return; let to = ""; try { to = sessionStorage.getItem("sainham.next") ?? ""; sessionStorage.removeItem("sainham.next"); } catch { /* 저장이 막힌 브라우저 */ } router.replace(/^\/s\/[0-9a-f]{48}$/.test(to) ? to : "/"); }, [a.step, router]);
  const go = async (provider: string) => {
    setBusy(provider); setErr("");
    try { const { error } = await (await sb()).auth.signInWithOAuth({ provider: provider as Provider, options: { redirectTo: `${location.origin}/login` } }); if (error) throw error; }
    catch { setBusy(""); setErr("로그인 화면을 열지 못했어요. 다시 눌러 주세요."); }
  };
  return <div className="login"><div className="orb"><Photo name="hello" alt="" soon /></div><div><h1>계약서 보내고<br />서명까지 받으세요</h1><p className="mu">서명하는 상대는 로그인하지 않아요.</p></div>
    {err && <p className="err" role="alert">{err}</p>}
    {a.step === "offline" ? <div className="card stack"><p>서버와 연결이 안 돼요.</p><button className="btn" onClick={() => void load()}>다시 연결</button></div> : a.me ? <p className="card" role="status">{a.me.name || "내 계정"}(으)로 들어가는 중이에요.</p> : <div className="card stack">{SOCIAL.map(([id, cls, name]) => <button key={id} className={`btn ${cls}`} disabled={!!busy} onClick={() => void go(id)}>{busy === id ? "여는 중" : name}</button>)}</div>}
    <p><Link className="inline" href="/privacy">저장하는 정보 보기</Link></p></div>;
}
