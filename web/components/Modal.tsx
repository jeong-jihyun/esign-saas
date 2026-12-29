"use client";
import { useEffect, useRef } from "react";
/** 폰에서는 아래에서, 넓은 화면에서는 가운데에 열린다 */
export function Modal({ title, close, wide, children }: { title: string; wide?: boolean; close: () => void; children: React.ReactNode }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = r.current!; if (!d.open) d.showModal(); document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);
  return <dialog ref={r} className={wide ? "wide" : undefined} aria-label={title} onClose={close} onClick={(e) => { if (e.target === r.current) r.current.close(); }}><div className="stack"><h2>{title}</h2>{children}</div></dialog>;
}
