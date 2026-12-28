"use client";
import { useEffect, useRef, useState } from "react";
import { getStroke } from "perfect-freehand";
import { Modal } from "./Modal";
const INK = "#12306B", MAX = 1000;
/** 그린 부분만 잘라 가로 1000px 이하 PNG로 만든다 */
function crop(c: HTMLCanvasElement): string {
  const { width: w, height: h } = c, a = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const cw = x1 - x0 + 9, ch = y1 - y0 + 9, k = Math.min(1, MAX / cw), o = document.createElement("canvas");
  o.width = Math.round(cw * k); o.height = Math.round(ch * k);
  o.getContext("2d")!.drawImage(c, x0 - 4, y0 - 4, cw, ch, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}
type Dot = [number, number];
/** 받은 점들을 부드러운 획 하나로 바꾼다. 손떨림은 streamline이 줄이고, 굵기는 빠르게 그을수록 가늘어진다 */
function stroke(dots: Dot[], last: boolean): Path2D {
  const o = getStroke(dots, { size: 5, thinning: 0.45, smoothing: 0.7, streamline: 0.55, simulatePressure: true, last }) as Dot[], p = new Path2D();
  if (o.length < 3) return p;
  o.forEach(([x, y], i) => { const [a, b] = o[(i + 1) % o.length]; if (i) p.quadraticCurveTo(x, y, (x + a) / 2, (y + b) / 2); else p.moveTo((x + a) / 2, (y + b) / 2); });
  p.closePath(); return p;
}
export function Pad({ name, label = "이 서명으로 저장", close, done }: { name: string; label?: string; close: () => void; done: (png: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), old = useRef<Path2D[]>([]), now = useRef<Dot[]>([]), id = useRef<number | null>(null), raf = useRef(0), typedOn = useRef(false), [ready, setReady] = useState(false);
  const setup = () => { const c = ref.current!, r = Math.max(2, devicePixelRatio || 1); cancelAnimationFrame(raf.current); raf.current = 0; c.width = c.clientWidth * r; c.height = c.clientHeight * r; const g = c.getContext("2d")!; g.scale(r, r); g.fillStyle = INK; old.current = []; now.current = []; id.current = null; typedOn.current = false; setReady(false); };
  useEffect(() => { setup(); return () => cancelAnimationFrame(raf.current); }, []);
  const draw = () => { raf.current = 0; const c = ref.current; if (!c) return; const g = c.getContext("2d")!; g.clearRect(0, 0, c.clientWidth, c.clientHeight); old.current.forEach((p) => g.fill(p)); if (now.current.length) g.fill(stroke(now.current, false)); };
  const at = (e: PointerEvent): Dot => { const c = ref.current!, b = c.getBoundingClientRect(); return [e.clientX - b.left - c.clientLeft, e.clientY - b.top - c.clientTop]; };
  const typed = () => { setup(); const c = ref.current!, g = c.getContext("2d")!, w = c.clientWidth; let s = 60; const font = () => `italic 700 ${s}px "Pretendard Variable", sans-serif`; g.font = font(); while (g.measureText(name).width > w - 40 && s > 16) { s -= 4; g.font = font(); } g.textAlign = "center"; g.fillText(name, w / 2, 160); typedOn.current = true; setReady(true); };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => { if (id.current !== null || e.button) return; if (typedOn.current) setup(); id.current = e.pointerId; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 일부 기기 */ } now.current = [at(e.nativeEvent)]; raf.current ||= requestAnimationFrame(draw); };
  // 화면이 한 번 바뀌는 사이에 지나간 점까지 모두 받는다. 손바닥 같은 다른 손가락은 무시한다
  const move = (e: React.PointerEvent) => { if (e.pointerId !== id.current) return; const n = e.nativeEvent, all = n.getCoalescedEvents?.() ?? []; now.current.push(...(all.length ? all : [n]).map(at)); raf.current ||= requestAnimationFrame(draw); };
  const end = (e: React.PointerEvent) => { if (e.pointerId !== id.current) return; id.current = null; if (now.current.length > 4) setReady(true); old.current.push(stroke(now.current, true)); now.current = []; cancelAnimationFrame(raf.current); draw(); };
  return <Modal title="서명을 그려 주세요" close={close}>
    <canvas ref={ref} className="pad" aria-label="서명 그리는 곳" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
    <div className="row"><button className="btn sm" onClick={setup}>지우기</button>{name.trim() && <button className="btn sm" style={{ flex: 1 }} onClick={typed}>이름 글씨로 하기</button>}</div>
    <button className="btn" disabled={!ready} onClick={() => done(crop(ref.current!))}>{label}</button>
    <button className="btn b2" onClick={close}>닫기</button>
  </Modal>;
}
