"use client";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { Spot } from "./draft";
import { MAX } from "./draft";
/** PDF 읽기 도구는 계약서를 다룰 때만 내려받는다. 글꼴 자료는 scripts/copy-pdfjs.mjs가 public/pdfjs에 넣는다. */
const tool = () => import("pdfjs-dist/legacy/build/pdf.mjs").then((m) => { m.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs"; return m; });
export type Sheet = { doc: PDFDocumentProxy; pages: number; ratios: number[] };
export class PdfError extends Error {}
export async function openPdf(bytes: Uint8Array, check = false): Promise<Sheet> {
  if (!new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-")) throw new PdfError("PDF 파일이 아니에요. 한글이나 워드에서 'PDF로 저장'한 파일을 올려 주세요");
  const m = await tool().catch(() => { throw new PdfError("PDF 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요"); });
  let doc: PDFDocumentProxy;
  try { doc = await m.getDocument({ data: bytes.slice(), cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/", iccUrl: "/pdfjs/iccs/" }).promise; }
  catch (e) { throw new PdfError((e as Error).name === "PasswordException" ? "비밀번호가 걸린 PDF예요. 비밀번호를 풀고 다시 올려 주세요" : "파일이 손상되어 열 수 없어요. PDF를 다시 저장해서 올려 주세요"); }
  if (doc.numPages > MAX.pages) { void doc.loadingTask.destroy(); throw new PdfError(`${MAX.pages}쪽까지 올릴 수 있어요. 이 파일은 ${doc.numPages}쪽이에요`); }
  // 완료본을 만들 때 쓰는 도구로도 열리는지 미리 본다. 모두 서명한 뒤에 못 합치면 큰일이다
  const locked = !check ? "" : await import("pdf-lib").then(async (l) => { try { await l.PDFDocument.load(bytes, { updateMetadata: false }); return ""; } catch (e) { return /encrypt/i.test((e as Error).message) ? "편집이 잠긴 PDF예요. 파일을 열어 '인쇄 → PDF로 저장'한 새 파일을 올려 주세요" : "서명을 합칠 수 없는 형식이에요. 파일을 열어 '인쇄 → PDF로 저장'한 새 파일을 올려 주세요"; } }, () => "PDF 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요");
  if (locked) { void doc.loadingTask.destroy(); throw new PdfError(locked); }
  const ratios: number[] = [];
  for (let i = 1; i <= doc.numPages; i++) { const v = (await doc.getPage(i)).getViewport({ scale: 1 }); ratios.push(v.height / v.width); }
  return { doc, pages: doc.numPages, ratios };
}
/** 글자를 읽어 서명 자리와 보증 문구를 찾는다. 스캔한 계약서는 글자가 없어서 빈손이다. */
export async function readText(s: Sheet): Promise<{ spots: Spot[]; bond: boolean }> {
  const spots: Spot[] = []; let bond = false;
  for (let p = 0; p < s.pages; p++) {
    const page = await s.doc.getPage(p + 1), v = page.getViewport({ scale: 1 }), items = (await page.getTextContent()).items.filter((x) => "str" in x), all = items.map((x) => x.str).join("");
    const starts: number[] = []; let n = 0; for (const x of items) { starts.push(n); n += x.str.length; }
    const at = (c: number) => { let i = starts.length - 1; while (i > 0 && starts[i] > c) i--; const x = items[i], [vx, vy] = v.convertToViewportPoint(x.transform[4] + x.width * (c - starts[i] + 0.5) / Math.max(1, x.str.length), x.transform[5] + x.height * 0.35); return [vx, vy]; };
    for (const m of all.matchAll(/[(（]\s*(?:서\s*명|날\s*인|인|印|서\s*명\s*(?:또\s*는|및|·|\/)\s*(?:날\s*)?인)\s*[)）]/g)) { const a = at(m.index), b = at(m.index + m[0].length - 1); spots.push({ p, x: (a[0] + b[0]) / 2 / v.width * 100, y: a[1] / v.height * 100 }); }
    bond ||= /연\s*대\s*보\s*증|보\s*증\s*인/.test(all);
  }
  return { spots, bond };
}
