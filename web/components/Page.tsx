"use client";
import { useEffect, useRef, useState } from "react";
import type { Sheet } from "@/lib/pdf";
/** 계약서 한 쪽. 손가락으로 확대해도 또렷하게 화면보다 크게 그린다. */
export function Page({ sheet, p, className = "", children, ...rest }: { sheet: Sheet; p: number } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLCanvasElement>(null), [busy, setBusy] = useState(true), [bad, setBad] = useState(false);
  useEffect(() => {
    let stop = () => {}, off = false; setBusy(true); setBad(false);
    void (async () => {
      const page = await sheet.doc.getPage(p + 1), c = ref.current; if (off || !c) return;
      const wide = Math.min(2000, Math.max(1200, c.clientWidth * Math.max(2, devicePixelRatio))), scale = wide / page.getViewport({ scale: 1 }).width, viewport = page.getViewport({ scale });
      const tmp = document.createElement("canvas"); tmp.width = Math.round(viewport.width); tmp.height = Math.round(viewport.height);
      const job = page.render({ canvas: tmp, viewport }); stop = () => job.cancel(); await job.promise; if (off) return;
      c.width = tmp.width; c.height = tmp.height; c.getContext("2d")!.drawImage(tmp, 0, 0); tmp.width = 0; setBusy(false);
    })().catch(() => { if (!off) { setBad(true); setBusy(false); } });
    return () => { off = true; stop(); };
  }, [sheet, p]);
  return <div className={`pg ${className}`} style={{ aspectRatio: `1 / ${sheet.ratios[p]}` }} {...rest}><canvas ref={ref} role="img" aria-label={`계약서 ${p + 1}쪽`} style={{ opacity: busy ? 0.25 : 1 }} />{(busy || bad) && <p className="load" role="status">{bad ? "이 쪽을 보여 드리지 못했어요" : "불러오는 중"}</p>}{children}</div>;
}
