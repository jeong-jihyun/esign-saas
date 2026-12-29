"use client";
import { useState } from "react";
import Link from "next/link";
import { Photo } from "@/components/art";
import { DocCard } from "@/components/DocCard";
import { Icon, type IconName } from "@/components/icons";
import { MyTemplates, TemplateCards } from "@/components/TemplateCards";
import { useAccount } from "@/lib/account";
import { dayText, daysLeft, koreaTime, turn, type Doc } from "@/lib/doc";
import { useDocs } from "@/lib/docs";

const Hello = ({ children, text, go }: { children: React.ReactNode; text: string; go?: [string, string] }) => <section className="hi"><div><h1>안녕하세요!<br />{children}</h1><p className="mu">{text}</p></div><div className="orb"><Photo name="hello" alt="휴대폰을 함께 보며 웃는 두 사람" soon /></div>{go && <Link className="btn" href={go[0]}>{go[1]}</Link>}</section>;

function Week({ docs }: { docs: Doc[] }) {
  const days = [...Array(7)].map((_, i) => ({ i, at: koreaTime(i, 12), list: docs.filter((d) => daysLeft(d.due) === i) }));
  const [on, setOn] = useState(() => days.find((x) => x.list.length)?.i ?? 0), day = days[on];
  return <section className="sec"><h2>다가오는 기한</h2>
    <div className="card"><div className="week">{days.map((x) => <button key={x.i} className={x.list.length ? "has" : ""} aria-pressed={x.i === on} aria-label={`${x.i ? new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", weekday: "short" }).format(x.at) : "오늘"} ${dayText(x.at).replace(/^.*월 |일$/g, "")}, ${dayText(x.at)}, 기한 ${x.list.length}건`} onClick={() => setOn(x.i)}>{x.i ? new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", weekday: "short" }).format(x.at) : "오늘"}<b className="num">{dayText(x.at).replace(/^.*월 |일$/g, "")}</b></button>)}</div></div>
    {day.list.length ? <div className="g2">{day.list.map((d) => <DocCard key={d.id} d={d} />)}</div> : <p className="mu">{dayText(day.at)}에 끝나는 계약서는 없어요.</p>}
  </section>;
}
const Todo = ({ icon, title, text, href, done }: { icon: IconName; title: string; text: string; href: string; done: boolean }) => <Link className={done ? "doc" : "doc hot"} href={href}><span className="art"><Icon name={icon} /></span><span className="g"><h3>{title}</h3><span className={done ? "s good" : "s mu"}>{done ? "✓ 했어요" : text}</span></span><Icon name="next" /></Link>;

export default function Home() {
  const a = useAccount(), { docs, sample, ready, fail } = useDocs();
  if (fail) return <div className="secs"><Hello text="인터넷을 확인하고 새로고침해 주세요."><em>계약서</em>를<br />불러오지 못했어요</Hello></div>;
  if (!ready) return <div className="secs"><Hello text="잠시만 기다려 주세요."><em>계약서</em>를<br />불러오고 있어요</Hello></div>;
  const going = docs.filter((d) => d.status === "going").sort((x, y) => +x.due - +y.due), mine = going.filter((d) => turn(d).some((x) => x.me)), wait = going.filter((d) => !turn(d).some((x) => x.me)), stopped = docs.filter((d) => d.status === "declined" || d.status === "expired");
  const sorted = <>{going.length > 0 && <section className="sec"><div className="row btw"><h2>오늘의 할 일</h2><Link className="btn sm" href="/docs">전체 보기</Link></div>{mine.map((d) => <DocCard key={d.id} d={d} hot />)}{wait.length > 0 && <div className="g2">{wait.slice(0, 6).map((d) => <DocCard key={d.id} d={d} />)}</div>}</section>}
    {going.length > 0 && <Week docs={going} />}
    {stopped.length > 0 && <section className="sec"><h2>다시 볼 문서</h2><div className="g2">{stopped.slice(0, 4).map((d) => <DocCard key={d.id} d={d} />)}</div></section>}</>;
  if (!sample) { const p = a.profile, set = !!p.company && !!p.signature, drafts = docs.filter((d) => d.status === "draft"); return <div className="secs">
    <Hello text={set ? "계약서 PDF만 있으면 돼요." : "먼저 두 가지만 준비해 주세요."} go={set ? ["/send", "계약서 올리기"] : ["/my", "보낼 준비하기"]}><em>{p.name ? `${p.name} 님` : "반가워요"}</em><br />어서 오세요</Hello>
    {!set && <section className="sec"><h2>보낼 준비</h2><div className="g2"><Todo icon="my" title="이름과 회사 적기" text="상대에게 누가 보냈는지 보여요" href="/my" done={!!p.company} /><Todo icon="pen" title="내 서명 만들기" text="한 번 만들면 계속 쓸 수 있어요" href="/my" done={!!p.signature} /></div></section>}
    {sorted}
    {drafts.length > 0 ? <section className="sec"><div className="row btw"><h2>작성 중인 계약서</h2><Link className="btn sm" href="/docs">전체 보기</Link></div><div className="g2">{drafts.slice(0, 4).map((d) => <DocCard key={d.id} d={d} />)}</div></section> : !docs.length && <section className="sec"><h2>내 계약서</h2><div className="card tc wide"><Photo name="done" alt="휴대폰을 보며 기뻐하는 사람" /><div><h3>아직 보낸 계약서가 없어요</h3><p className="mu">계약서를 보내면 누가 서명했는지 여기에서 볼 수 있어요.</p></div></div></section>}
    <MyTemplates top />
  </div>; }
  return <div className="secs">
    <Hello text="상대는 가입하지 않고 휴대폰으로 서명해요." go={["/login", "로그인하고 시작하기"]}><em>계약서</em>를 보내고<br />서명을 받아요</Hello>
    <p className="note">아래는 둘러보기용 예시예요. 로그인하면 내 계약서가 보여요.</p>
    {sorted}
    <section className="sec"><div className="row btw"><h2>자주 쓰는 서식</h2><Link className="btn sm" href="/templates">전체 보기</Link></div><TemplateCards /></section>
  </div>;
}
