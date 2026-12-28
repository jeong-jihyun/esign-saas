"use client";
import { useEffect, useRef, useState } from "react";
import { Modal } from "./Modal";
const INK = "#12306B", MAX = 600;
/** 그린 부분만 잘라 가로 600px 이하 PNG로 만든다 */
function crop(c: HTMLCanvasElement): string {
  const { width: w, height: h } = c, a = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const cw = x1 - x0 + 9, ch = y1 - y0 + 9, k = Math.min(1, MAX / cw), o = document.createElement("canvas");
  o.width = Math.round(cw * k); o.height = Math.round(ch * k);
  o.getContext("2d")!.drawImage(c, x0 - 4, y0 - 4, cw, ch, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}
export function Pad({ name, close, done }: { name: string; close: () => void; done: (png: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), on = useRef(false), n = useRef(0), [ready, setReady] = useState(false);
  const setup = () => { const c = ref.current!, r = devicePixelRatio || 1, b = c.getBoundingClientRect(); c.width = b.width * r; c.height = b.height * r; const g = c.getContext("2d")!; g.scale(r, r); g.lineWidth = 3; g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = INK; n.current = 0; setReady(false); };
  useEffect(setup, []);
  const at = (e: React.PointerEvent): [number, number] => { const b = ref.current!.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const typed = () => { setup(); const c = ref.current!, g = c.getContext("2d")!, w = c.getBoundingClientRect().width; let s = 60; const font = () => `italic 700 ${s}px "Pretendard Variable", sans-serif`; g.font = font(); while (g.measureText(name).width > w - 40 && s > 16) { s -= 4; g.font = font(); } g.textAlign = "center"; g.fillText(name, w / 2, 130); setReady(true); };
  const end = () => { on.current = false; };
  return <Modal title="서명을 그려 주세요" close={close}>
    <canvas ref={ref} className="pad" aria-label="서명 그리는 곳"
      onPointerDown={(e) => { on.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 일부 기기 */ } const g = ref.current!.getContext("2d")!; g.beginPath(); g.moveTo(...at(e)); }}
      onPointerMove={(e) => { if (!on.current) return; const g = ref.current!.getContext("2d")!; g.lineTo(...at(e)); g.stroke(); if (++n.current > 4) setReady(true); }} onPointerUp={end} onPointerCancel={end} />
    <div className="row"><button className="btn sm" onClick={setup}>지우기</button>{name.trim() && <button className="btn sm" style={{ flex: 1 }} onClick={typed}>이름 글씨로 하기</button>}</div>
    <button className="btn" disabled={!ready} onClick={() => done(crop(ref.current!))}>이 서명으로 저장</button>
    <button className="btn b2" onClick={close}>닫기</button>
  </Modal>;
}
