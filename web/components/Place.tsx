"use client";
import { useEffect, useRef, useState } from "react";
import { autoPlace, COLORS, KINDS, label, makeField, MAX, moveTo, resize, unsigned, type Draft, type Field, type Kind } from "@/lib/draft";
import { readText, type Sheet } from "@/lib/pdf";
import { Page } from "./Page";
import { toast } from "./Shell";
/** 서명 칸 놓기: 자리를 누르면 놓이고, 끌면 옮겨진다 */
export function Place({ d, set, sheet, err, next }: { next: React.ReactNode; d: Draft; set: (f: (d: Draft) => Draft) => void; sheet: Sheet; err?: string }) {
  const [who, setWho] = useState((unsigned(d.signers, d.fields)[0] ?? d.signers[0]).key), [kind, setKind] = useState<Kind>("sign"), [p, setP] = useState(() => Math.min(...d.fields.map((f) => f.p), sheet.pages - 1)), [on, setOn] = useState(""), [busy, setBusy] = useState(false);
  const drag = useRef<{ id: string; dx: number; dy: number; r: DOMRect } | null>(null), color = (k: string) => COLORS[d.signers.findIndex((x) => x.key === k)], no = (k: string) => d.signers.findIndex((x) => x.key === k) + 1, name = (k: string) => label(d.signers, d.signers[no(k) - 1]);
  // 빠진 사람이 있다고 알릴 때는 그 사람을 골라 둔다
  useEffect(() => { const x = err && unsigned(d.signers, d.fields)[0]; if (x) { setWho(x.key); setKind("sign"); setOn(""); } }, [err]); // eslint-disable-line
  const edit = (id: string, f: (x: Field) => Field) => set((v) => ({ ...v, fields: v.fields.map((x) => (x.id === id ? f(x) : x)) })), del = (id: string) => { set((v) => ({ ...v, fields: v.fields.filter((x) => x.id !== id) })); setOn(""); };
  const put = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest(".fd")) return;
    if (d.fields.length >= MAX.fields) return toast(`칸은 ${MAX.fields}개까지 놓을 수 있어요`);
    const r = e.currentTarget.getBoundingClientRect(), f = makeField(who, kind, p, (e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100, sheet.ratios[p]);
    set((v) => ({ ...v, fields: [...v.fields, f] })); setOn(f.id);
    // 서명 칸을 놓으면 아직 없는 다음 사람으로 넘어간다
    const left = kind === "sign" && unsigned(d.signers, [...d.fields, f])[0];
    if (left) { setWho(left.key); setOn(""); toast(`이제 ${label(d.signers, left)} 님의 서명 자리를 눌러 주세요`); }
  };
  const auto = async () => {
    setBusy(true); const { spots } = await readText(sheet).catch(() => ({ spots: [] })); setBusy(false);
    const r = autoPlace(d.signers, d.fields, spots, sheet.pages, (i) => sheet.ratios[i]);
    if (!r.added) return toast("모두 서명 칸이 있어요");
    set((v) => ({ ...v, fields: r.fields })); setP(r.fields[d.fields.length].p); setOn("");
    toast(r.found === r.added ? "서명 자리를 찾아 놓았어요. 맞는지 확인해 주세요" : r.found ? "못 찾은 자리는 마지막 쪽에 놓았어요. 끌어서 옮겨 주세요" : "서명 자리를 못 찾아 마지막 쪽에 놓았어요. 끌어서 옮겨 주세요");
  };
  const go = (n: number) => { setP(n); setOn(""); }, sel = d.fields.find((f) => f.id === on && f.p === p), KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  return <div className="split">
    <div className="side"><div className="tools"><p className="lb">누구의 칸인가요?</p><div className="chips">{d.signers.map((x) => <button key={x.key} className="chip who" style={{ "--c": color(x.key) } as React.CSSProperties} aria-pressed={who === x.key} onClick={() => { setWho(x.key); setOn(""); }}>{label(d.signers, x)} {d.fields.filter((f) => f.s === x.key).length}</button>)}</div>
      <p className="lb">무슨 칸인가요?</p><div className="chips">{(Object.keys(KINDS) as Kind[]).map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{KINDS[k].name}</button>)}</div></div>
      <button className="btn b2" disabled={busy} onClick={() => void auto()}>{busy ? "찾는 중" : "서명 자리 자동으로 놓기"}</button><p className="s mu" style={{ marginTop: 10 }}>놓은 칸은 끌어서 옮길 수 있어요.</p><div className="nx">{next}</div></div>
    <div>
      <div className="fbar" aria-live="polite"><select className="in who" aria-label={sel ? "이 칸의 주인" : "누구의 칸을 놓을지"} style={{ "--c": color(sel?.s ?? who) } as React.CSSProperties} value={sel?.s ?? who} onChange={(e) => { const s = e.target.value; if (sel) edit(sel.id, (x) => ({ ...x, s })); setWho(s); }}>{d.signers.map((x) => <option key={x.key} value={x.key}>{no(x.key)} {label(d.signers, x)}</option>)}</select>{sel ? <><button className="btn sm" onClick={() => edit(sel.id, (x) => resize(x, 1 / 1.2))}>작게</button><button className="btn sm" onClick={() => edit(sel.id, (x) => resize(x, 1.2))}>크게</button><button className="btn sm b3" onClick={() => del(sel.id)}>지우기</button></> : <span className="s mu">{KINDS[kind].name} 자리를 누르세요</span>}</div>
      {err && <p className="err" role="alert" id="fields" tabIndex={-1}>{err}</p>}
      <Page sheet={sheet} p={p} className="place" onClick={put}>{d.fields.filter((f) => f.p === p).map((f) => <div key={f.id} className={f.id === on ? "fd on" : "fd"} role="group" tabIndex={0} aria-label={`${name(f.s)} ${KINDS[f.t].name} 칸. 화살표로 옮기고 Delete로 지워요`} style={{ "--c": color(f.s), left: `${f.x}%`, top: `${f.y}%`, width: `${f.w}%`, height: `${f.h}%` } as React.CSSProperties}
        onFocus={() => setOn(f.id)} onKeyDown={(e) => { const k = KEYS[e.key]; if (k) { e.preventDefault(); edit(f.id, (x) => moveTo(x, x.x + k[0], x.y + k[1])); } else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); del(f.id); } }}
        onPointerDown={(e) => { if (e.button) return; const r = e.currentTarget.parentElement!.getBoundingClientRect(); drag.current = { id: f.id, r, dx: (e.clientX - r.left) / r.width * 100 - f.x, dy: (e.clientY - r.top) / r.height * 100 - f.y }; setOn(f.id); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 일부 기기 */ } }}
        onPointerMove={(e) => { const g = drag.current; if (!g || g.id !== f.id) return; const x = (e.clientX - g.r.left) / g.r.width * 100 - g.dx, y = (e.clientY - g.r.top) / g.r.height * 100 - g.dy; edit(f.id, (v) => moveTo(v, x, y)); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>{f.t === "check" ? no(f.s) : `${no(f.s)} ${KINDS[f.t].name}`}</div>)}</Page>
      <div className="pager"><button className="btn b2 sm" disabled={!p} onClick={() => go(p - 1)}>이전 쪽</button><select className="in" aria-label="쪽 고르기" value={p} onChange={(e) => go(+e.target.value)}>{sheet.ratios.map((_, i) => { const n = d.fields.filter((f) => f.p === i).length; return <option key={i} value={i}>{i + 1} / {sheet.pages}쪽{n ? ` (칸 ${n}개)` : ""}</option>; })}</select><button className="btn b2 sm" disabled={p >= sheet.pages - 1} onClick={() => go(p + 1)}>다음 쪽</button></div>
    </div>
  </div>;
}
