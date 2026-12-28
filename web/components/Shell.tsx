"use client";
import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { load, startAccount, useAccount } from "@/lib/account";
import { Logo } from "./art";
import { Icon, type IconName } from "./icons";

let msg = "", timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>(), tell = () => subs.forEach((f) => f());
export function toast(text: string) { msg = text; tell(); clearTimeout(timer); timer = setTimeout(() => { msg = ""; tell(); }, 2600); }
function Toast() { const m = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => msg, () => ""); return <div className={m ? "toast on" : "toast"} role="status" aria-live="polite">{m}</div>; }

const MENU: [string, string, IconName][] = [["/", "홈", "home"], ["/docs", "문서", "docs"], ["/send", "보내기", "send"], ["/templates", "서식", "tpl"], ["/my", "마이", "my"]];
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), a = useAccount();
  useEffect(() => { void startAccount(); }, []);
  const who = a.step === "in" ? [a.profile.name && `${a.profile.name} 님`, a.profile.company].filter(Boolean).join(", ") || "로그인했어요." : a.step === "out" ? "아직 로그인하지 않았어요. 예시를 보여 드려요." : a.step === "wait" ? "\u00a0" : "";
  // 링크를 받은 사람에게는 메뉴 없이 계약서만 보여 준다
  if (path.startsWith("/s/")) return <><header className="top"><span className="brand"><Logo />사인함</span></header><main className="guest">{children}</main><Toast /></>;
  return <>
    <header className="top"><Link className="brand" href="/"><Logo />사인함</Link>{a.step === "out" && path !== "/login" && <Link className="btn sm" href="/login">로그인</Link>}</header>
    <p className="whoami">{who || <>서버와 연결이 안 돼요. <button className="inline" onClick={() => void load()}>다시 연결</button></>}</p>
    <div className="body">
      <nav className="nav" aria-label="주 메뉴">{MENU.map(([href, name, icon]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}><Icon name={icon} />{name}</Link>)}</nav>
      <main>{children}</main>
    </div>
    <Toast />
  </>;
}
