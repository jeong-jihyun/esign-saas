import Link from "next/link";
import { badge, dueBadge, signedCount, summary, type Doc } from "@/lib/doc";
import { Icon } from "./icons";
export const Tag = ({ d }: { d: Doc }) => { const b = badge(d); return <span className={`tag t-${b.tone}`}>{b.tone === "ok" && "✓ "}{b.text}</span>; };
export function DocCard({ d, on, hot }: { d: Doc; on?: boolean; hot?: boolean }) {
  const n = signedCount(d), all = d.signers.length, due = dueBadge(d), stopped = ["declined", "expired", "void"].includes(d.status);
  return <Link className={hot ? "doc hot" : "doc"} href={`/docs?id=${d.id}`} aria-current={on || undefined} scroll={false}>
    {hot || stopped || d.status === "draft" ? <span className="art"><Icon name={d.status === "draft" ? "tpl" : hot ? "pen" : "redo"} /></span> : <span className="ring" style={{ "--v": `${n / all * 100}%` } as React.CSSProperties} role="img" aria-label={`${all}명 중 ${n}명 서명`}><span className="num">{n}/{all}</span></span>}
    <span className="g"><span className="ln"><Tag d={d} />{due && <b className="s num">{due}</b>}</span><h3>{d.title}</h3><span className="s mu">{summary(d)}</span></span><Icon name="next" />
  </Link>;
}
