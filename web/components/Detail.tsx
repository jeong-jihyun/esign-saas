"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "@/lib/api";
import { DAYS } from "@/lib/draft";
import { dayText, dueBadge, timeText, turn, type Doc, type Signer } from "@/lib/doc";
import { copyDoc, dropSent, loadDrafts, useDrafts } from "@/lib/drafts";
import { Contract, Thumb } from "./Contract";
import { Tag } from "./DocCard";
import { Final } from "./Final";
import { Icon } from "./icons";
import { Modal } from "./Modal";
import { SaveTemplate } from "./SaveTemplate";
import { toast } from "./Shell";
/** 보낸 계약서 하나. 예시 문서(live 아님)에서는 감사 기록만 본다 */
export function Detail({ d, live }: { d: Doc; live: boolean }) {
  const router = useRouter(), { who, list } = useDrafts(), row = live ? list?.find((x) => x.id === d.id) : undefined, [open, setOpen] = useState<"" | "log" | "void" | "drop" | "more" | "tpl" | "see">(""), [days, setDays] = useState(7), [grown, setGrown] = useState(""), [url, setUrl] = useState(""), [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const now = turn(d), due = dueBadge(d), others = now.filter((x) => !x.me), mine = now.find((x) => x.me), many = others.length > 1;
  const run = async (name: string, f: () => Promise<string>) => { setBusy(name); setErr(""); const bad = await f().catch(() => "잠시 문제가 생겼어요. 조금 뒤 다시 해 주세요"); setBusy(""); if (bad) { setErr(bad); setOpen(""); } };
  const link = async (x: Signer) => { const r = await call<{ url: string }>({ a: "link", id: d.id, signer: x.id }); if (!r.ok) return r.msg; if (x.me) router.push(new URL(r.url).pathname); else setUrl(r.url); return ""; };
  const remind = async (x: Signer) => { const r = await call({ a: "remind", id: d.id, signer: x.id }); void loadDrafts(who); if (!r.ok) return r.msg; toast(`${x.name} 님에게 다시 알렸어요`); return ""; };
  const stop = async () => { const r = await call({ a: "void", id: d.id }); void loadDrafts(who); if (!r.ok) return r.msg; setOpen(""); toast("보내기를 취소했어요"); return ""; };
  const more = async () => { const r = await call<{ failed: string[] }>({ a: "extend", id: d.id, days }); if (!r.ok) return r.msg; await loadDrafts(who); setGrown(r.failed.length ? `${r.failed.join(", ")} 님에게는 메일이 안 갔어요. 서명 링크를 복사해 보내 주세요.` : others.length ? `${others.map((x) => x.name).join(", ")} 님에게 새 기한을 메일로 보냈어요.` : "지금은 내 차례라 메일은 가지 않았어요."); return ""; };
  const again = async () => { const r = await copyDoc(d.id); if (r.err) return r.err; router.push(`/send?id=${r.id}`); return ""; };
  const drop = async () => { const bad = await dropSent(d.id); if (bad) return bad; toast("계약서를 지웠어요"); router.replace("/docs"); return ""; };
  const step = (x: Signer, on: boolean) => x.step === "signed" ? `${timeText(x.at!)} 서명` : x.step === "declined" ? `${timeText(x.at!)} 거절` : d.status !== "going" ? "서명하지 않음" : x.step === "viewed" ? `${timeText(x.at!)} 열어 봄, 서명 기다림` : on ? (x.me ? "내가 서명할 차례예요" : x.mailOk === false ? "메일이 안 갔어요. 링크를 복사해 보내 주세요" : "링크를 보냈고, 아직 열지 않았어요") : "앞사람이 서명하면 링크가 가요";
  return <>
    <div className="head"><Link className="ib" href="/docs" aria-label="목록으로"><Icon name="back" /></Link><h1>{d.title}</h1></div>
    <div className="row" style={{ marginBottom: 18 }}><Tag d={d} />{due && <b className="s num">{due}</b>}{row && <button className="btn sm see" onClick={() => setOpen("see")}>계약서 보기</button>}</div>
    {d.why && <p className="note wa any" style={{ marginBottom: 18 }}><b>거절 이유</b><br />{d.why}</p>}
    <div className={row ? "dt" : undefined}><div><ol className="tl">{d.signers.map((x, i) => { const on = now.includes(x), c = x.step === "signed" ? "done" : x.step === "declined" ? "bad" : on ? "now" : ""; return <li key={i} className={c}><span className="pt">{c === "done" ? "✓" : c === "bad" ? "!" : i + 1}</span><h3>{x.name}{x.me && live ? "(나)" : ""} <span className="mu s">{x.org}</span></h3><p className={on && x.mailOk === false && x.step === "sent" ? "s err" : "s mu num"}>{step(x, on)}</p></li>; })}</ol>
    {live && mine && d.order === "seq" && d.signers.some((x) => x.step === "wait") && <p className="note wa" style={{ marginTop: 14 }}><b>아직 상대에게 메일이 가지 않았어요.</b><br />내가 먼저 서명하면 바로 다음 사람에게 메일이 가요.</p>}
    {live && d.status === "done" && <Final d={d} />}
    <hr /><dl className="dl"><dt>서명 기한</dt><dd>{dayText(d.due)} 자정 전까지</dd><dt>서명 순서</dt><dd>{d.order === "seq" ? "순서대로" : "동시에"}</dd>{d.status === "going" && d.remind !== undefined && <><dt>자동 알림</dt><dd>{d.remind ? "링크를 받고 2일, 5일째 아침 9시" : "보내지 않음"}</dd></>}<dt>참조</dt><dd className="any">{d.cc || "없음"}</dd></dl>
    {err && <p className="err" role="alert" style={{ marginTop: 14 }}>{err}</p>}
    <div className="acts">
      {live && mine && <button className="btn" disabled={!!busy} onClick={() => void run("me", () => link(mine))}>{busy === "me" ? "여는 중" : "내 서명하기"}</button>}
      {live && others.map((x, i) => <button key={"r" + i} className={mine ? "btn b2" : "btn"} disabled={!!busy} onClick={() => void run("r" + i, () => remind(x))}>{busy === "r" + i ? "보내는 중" : `${x.name} 님에게 다시 알림`}</button>)}
      {live && others.map((x, i) => <button key={"l" + i} className="btn b2" disabled={!!busy} onClick={() => void run("l" + i, () => link(x))}><Icon name="copy" />{many ? `${x.name} 님 링크 복사` : "서명 링크 복사"}</button>)}
      {live && ["declined", "expired", "void"].includes(d.status) && <button className="btn" disabled={!!busy} onClick={() => void run("again", again)}>{busy === "again" ? "복사하는 중" : "고쳐서 새로 보내기"}</button>}
      {live && d.status === "going" && <button className="btn b2" onClick={() => { setGrown(""); setOpen("more"); }}>기한 늘리기</button>}
      <button className="btn b2" onClick={() => setOpen("log")}>감사 기록</button>
      {live && <button className="btn b2" onClick={() => setOpen("tpl")}>서식으로 저장</button>}
      {live && (d.status === "going" ? <button className="btn b3" onClick={() => setOpen("void")}>보내기 취소</button> : <button className="btn b3" onClick={() => setOpen("drop")}>지우기</button>)}
    </div></div>{row && <Thumb d={row} open={() => setOpen("see")} />}</div>
    {open === "see" && row && <Contract d={row} close={() => setOpen("")} />}
    {open === "log" && <Modal title="감사 기록" close={() => setOpen("")}><p className="s mu">언제 누가 무엇을 했는지 서비스가 기록한 내용이에요. 한국 시간 기준이에요.</p><table><tbody>{d.log.map((l, i) => <tr key={i}><td><b>{l.what}</b></td><td>{l.who}{l.more && <><br /><span className="s mu any">{l.more}</span></>}</td><td className="num s" style={{ textAlign: "right" }}>{timeText(l.at)}</td></tr>)}</tbody></table><form method="dialog"><button className="btn b2">닫기</button></form></Modal>}
    {open === "more" && grown && <Modal title="기한을 늘렸어요" close={() => setOpen("")}><p>새 기한은 <b>{dayText(d.due)}</b>까지예요.</p><p className="note">{grown}</p><button className="btn" onClick={() => setOpen("")}>확인</button></Modal>}
    {open === "more" && !grown && <Modal title="기한 늘리기" close={() => setOpen("")}><p>지금 기한은 {dayText(d.due)}이에요. 며칠 더 줄까요?</p><div className="chips">{DAYS.map((n) => <button key={n} className="chip" aria-pressed={days === n} onClick={() => setDays(n)}>{n}일</button>)}</div><p className="note">{others.length ? `${others.map((x) => x.name).join(", ")} 님에게 새 기한을 메일로 알리고, 자동 알림은 오늘부터 다시 세요.` : "지금은 내 차례라 메일은 가지 않아요."} 기한이 지난 뒤에는 늘릴 수 없어요.</p><button className="btn" disabled={!!busy} onClick={() => void run("more", more)}>{busy ? "늘리는 중" : `${dayText(new Date(+d.due + days * 864e5))}까지로 늘리기`}</button><button className="btn b2" onClick={() => setOpen("")}>닫기</button></Modal>}
    {open === "tpl" && <SaveTemplate id={d.id} close={() => setOpen("")} />}
    {open === "void" && <Modal title="보내기를 취소할까요?" close={() => setOpen("")}><p>받은 사람은 더 서명할 수 없고, 되돌릴 수 없어요. 링크를 받은 사람에게는 메일로 알려요.</p><button className="btn red" disabled={!!busy} onClick={() => void run("void", stop)}>{busy ? "취소하는 중" : "보내기 취소"}</button><button className="btn b2" onClick={() => setOpen("")}>그대로 두기</button></Modal>}
    {open === "drop" && <Modal title="이 계약서를 지울까요?" close={() => setOpen("")}><p>계약서와 완료본, 감사 기록이 모두 지워지고 되돌릴 수 없어요.{d.status === "done" && " 완료된 계약서는 나중에 증거로 필요할 수 있으니 완료본을 먼저 받아 두세요."}</p><button className="btn red" disabled={!!busy} onClick={() => void run("drop", drop)}>{busy ? "지우는 중" : "지우기"}</button><button className="btn b2" onClick={() => setOpen("")}>그대로 두기</button></Modal>}
    {url && <LinkBox url={url} title={d.title} close={() => setUrl("")} />}
  </>;
}
function LinkBox({ url, title, close }: { url: string; title: string; close: () => void }) {
  const [ok, setOk] = useState(false), share = typeof navigator !== "undefined" && "share" in navigator;
  return <Modal title="서명 링크" close={close}><p className="s mu">받는 사람 한 명만 쓰는 링크예요. 확인 코드는 그 사람 메일로 가요.</p><input className="in" readOnly aria-label="서명 링크" value={url} onFocus={(e) => e.target.select()} />
    <button className="btn" onClick={() => void navigator.clipboard.writeText(url).then(() => setOk(true), () => toast("링크를 길게 눌러 복사해 주세요"))}>{ok ? "✓ 복사했어요" : "링크 복사"}</button>{share && <button className="btn b2" onClick={() => void navigator.share({ title: "계약서 서명", text: `${title} 서명을 부탁드려요.`, url }).catch(() => {})}>카카오톡 등으로 보내기</button>}<button className="btn b2" onClick={close}>닫기</button></Modal>;
}
