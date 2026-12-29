/** 완료본 PDF 만들기(서버 전용). 서명 칸을 합치고 끝에 감사 기록 쪽을 붙인다. */
import { degrees, PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import subset from "subset-font";
import type { Field } from "./draft.ts";
export type Job = { title: string; id: string; from: string; sent: string; done: string; hash: string; order: "seq" | "all"; signers: { key: string; name: string; org: string; mail: string; me: boolean; at: string; ip: string; sign: string }[]; fields: Field[]; events: { at: string; what: string; who: string; more: string; ip: string }[] };
const INK = rgb(0.07, 0.19, 0.42), DARK = rgb(0.11, 0.13, 0.19), MUTE = rgb(0.36, 0.4, 0.47), LINE = rgb(0.86, 0.9, 0.95), BLUE = rgb(0.08, 0.33, 0.66);
const time = (t: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(t)).replace(/-/g, ". ").replace(" ", " ");
const date = (t: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "numeric", day: "numeric" }).format(new Date(t));

/** 감사 기록 쪽에 고정으로 쓰는 글자. 여기 없는 글자는 □로 나오므로 문구를 고치면 함께 고친다(npm test가 잡는다) */
const FIXED = "감사 기록 (이어짐) 사인함 모든 시각은 한국 표준시(KST)입니다. 이 쪽은 사인함이 서명 과정을 기록해 붙인 것입니다. 문서 번호 보낸 사람 시각 완료 순서 순서대로 동시에 서명한 사람 로그인 확인 메일 코드 지문 (SHA-256) 원본 서명본 지문은 파일이 한 글자라도 바뀌면 달라지는 값입니다. 이 쪽까지 포함한 최종 완료본의 지문은 파일 안에 적을 수 없어 사인함의 문서 화면에 보관합니다. □✓";
/** 쓰는 글자만 남긴 글꼴. pdf-lib에 든 줄이기 기능은 한글을 빠뜨려서 쓰지 않는다 */
async function slim(font: Uint8Array, j: Job) { const text = FIXED + JSON.stringify([j.title, j.from, j.signers.map((s) => [s.name, s.org, s.mail]), j.events]) + Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join(""); const f = await subset(Buffer.from(font), text, { targetFormat: "truetype" });
  // 글자 모양을 바꾸는 표(GSUB, GPOS)를 못 찾게 한다. 그대로 두면 시각의 쌍점 간격이 벌어진다
  for (let i = 0; i < f.readUInt16BE(4); i++) { const at = 12 + i * 16, tag = f.toString("latin1", at, at + 4); if (tag === "GSUB" || tag === "GPOS") f.write("Z", at + 3, "latin1"); } return f; }
const safe = (f: PDFFont, t: string) => { const has = new Set(f.getCharacterSet()); return [...t].map((c) => (has.has(c.codePointAt(0)!) ? c : "□")).join(""); };

/** 화면에 보이는 쪽(왼쪽 위가 0, 0)의 자리를 PDF 좌표로 바꾼다. 옆으로 돌린 쪽도 맞는다 */
export function place(page: Pick<PDFPage, "getCropBox" | "getMediaBox" | "getRotation">, f: { x: number; y: number; w: number; h: number }) {
  const c = page.getCropBox(), m = page.getMediaBox(), x0 = Math.max(c.x, m.x), y0 = Math.max(c.y, m.y), W = Math.min(c.x + c.width, m.x + m.width) - x0, H = Math.min(c.y + c.height, m.y + m.height) - y0, r = ((page.getRotation().angle % 360) + 360) % 360;
  const side = r % 180 === 90, pw = side ? H : W, ph = side ? W : H, w = f.w / 100 * pw, h = f.h / 100 * ph;
  /** 칸의 왼쪽 아래를 0, 0으로 본 자리(화면 방향)를 PDF 좌표로 */
  const at = (dx: number, dy: number) => { const u = f.x / 100 * pw + dx, v = (f.y + f.h) / 100 * ph - dy; return r === 90 ? { x: x0 + v, y: y0 + u } : r === 180 ? { x: x0 + W - u, y: y0 + v } : r === 270 ? { x: x0 + W - v, y: y0 + H - u } : { x: x0 + u, y: y0 + H - v }; };
  return { w, h, r, at };
}
const fit = (font: PDFFont, t: string, w: number, size: number) => Math.min(size, size * w / Math.max(1, font.widthOfTextAtSize(t, size)));
export async function makeFinal(file: Uint8Array, job: Job, full: { regular: Uint8Array; bold: Uint8Array }, sha: (b: Uint8Array) => string): Promise<{ body: string; final: string; bytes: Uint8Array }> {
  const doc = await PDFDocument.load(file, { updateMetadata: false }); doc.registerFontkit(fontkit);
  const fonts = { regular: await slim(full.regular, job), bold: await slim(full.bold, job) }, bold = await doc.embedFont(fonts.bold), pages = doc.getPages();
  for (const s of job.signers) {
    const img = await doc.embedPng(s.sign);
    for (const f of job.fields.filter((x) => x.s === s.key)) {
      const page = pages[f.p]; if (!page) throw new Error("없는 쪽"); const b = place(page, f), rotate = degrees(b.r);
      if (f.t === "sign") { const k = Math.min(b.w / img.width, b.h / img.height), w = img.width * k, h = img.height * k; page.drawImage(img, { ...b.at((b.w - w) / 2, (b.h - h) / 2), width: w, height: h, rotate }); }
      else if (f.t === "check") { const p = [[0.18, 0.5], [0.42, 0.24], [0.84, 0.78]].map(([x, y]) => b.at(x * b.w, y * b.h)); for (const i of [0, 1]) page.drawLine({ start: p[i], end: p[i + 1], thickness: Math.max(1, b.w * 0.09), color: INK, lineCap: 1 }); }
      else { const t = safe(bold, f.t === "date" ? date(s.at) : s.name), size = fit(bold, t, b.w * 0.94, b.h * 0.6); page.drawText(t, { ...b.at((b.w - bold.widthOfTextAtSize(t, size)) / 2, (b.h - size * 0.72) / 2), size, font: bold, color: INK, rotate }); }
    }
  }
  const signed = await doc.save(), body = sha(signed), out = await PDFDocument.load(signed, { updateMetadata: false }); out.registerFontkit(fontkit);
  await audit(out, job, body, fonts); out.setTitle(job.title); out.setProducer("사인함"); const bytes = await out.save(); return { body, final: sha(bytes), bytes };
}
async function audit(doc: PDFDocument, j: Job, body: string, fonts: { regular: Uint8Array; bold: Uint8Array }) {
  const R = await doc.embedFont(fonts.regular), B = await doc.embedFont(fonts.bold), L = 50, W = 495; let page!: PDFPage, y = 0, n = 0;
  const add = () => { page = doc.addPage([595, 842]); n++; y = 780; page.drawText(n > 1 ? "감사 기록 (이어짐)" : "감사 기록", { x: L, y, size: n > 1 ? 13 : 22, font: B, color: BLUE }); page.drawText("사인함", { x: L + W - B.widthOfTextAtSize("사인함", 11), y: y + 3, size: 11, font: B, color: BLUE }); page.drawText("모든 시각은 한국 표준시(KST)입니다. 이 쪽은 사인함이 서명 과정을 기록해 붙인 것입니다.", { x: L, y: 36, size: 8, font: R, color: MUTE }); y -= 34; };
  /** 폭에 맞춰 줄을 나눈다. 띄어쓰기가 없어도 나뉜다 */
  const wrap = (t: string, f: PDFFont, size: number, w: number) => { const out: string[] = []; let line = ""; for (const c of t.replace(/\s+/g, " ")) { if (line && f.widthOfTextAtSize(line + c, size) > w) { const k = c === " " ? line.length : line.lastIndexOf(" "); if (k > line.length * 0.5) { out.push(line.slice(0, k)); line = (line.slice(k) + c).trimStart(); } else { out.push(line); line = c.trimStart(); } } else line += c; } if (line) out.push(line); return out.length ? out : [""]; };
  const row = (cells: { t: string; x: number; w: number; f?: PDFFont; c?: typeof DARK; size?: number }[], rule = true) => { const ls = cells.map((c) => wrap(safe(c.f ?? R, c.t), c.f ?? R, c.size ?? 9.5, c.w)), h = Math.max(...ls.map((l) => l.length)) * 14 + 8; if (y - h < 60) add(); cells.forEach((c, i) => ls[i].forEach((t, k) => page.drawText(t, { x: L + c.x, y: y - 11 - k * 14, size: c.size ?? 9.5, font: c.f ?? R, color: c.c ?? DARK }))); y -= h; if (rule) page.drawLine({ start: { x: L, y: y + 1 }, end: { x: L + W, y: y + 1 }, thickness: 0.6, color: LINE }); };
  const head = (t: string) => { if (y < 130) add(); y -= 14; page.drawText(t, { x: L, y: y - 6, size: 13, font: B, color: DARK }); y -= 16; }, pair = (a: string, b: string, size?: number) => row([{ t: a, x: 0, w: 90, c: MUTE }, { t: b, x: 96, w: W - 96, f: B, size }]);
  add(); pair("문서", j.title); pair("문서 번호", j.id); pair("보낸 사람", j.from); pair("보낸 시각", time(j.sent)); pair("완료 시각", time(j.done)); pair("서명 순서", j.order === "seq" ? "순서대로" : "동시에");
  head("서명한 사람"); j.signers.forEach((s, i) => row([{ t: `${i + 1}. ${s.name}`, x: 0, w: 120, f: B }, { t: [s.org, s.mail].filter(Boolean).join(", ") || "-", x: 126, w: 160, c: MUTE }, { t: s.me ? "로그인 확인" : "메일 코드 확인", x: 292, w: 76 }, { t: `${time(s.at)}${s.ip ? `, IP ${s.ip}` : ""}`, x: 374, w: W - 374 }]));
  head("기록"); j.events.forEach((e) => row([{ t: time(e.at), x: 0, w: 120, c: MUTE }, { t: e.what, x: 126, w: 74, f: B }, { t: e.who, x: 206, w: 90 }, { t: [e.more, e.ip && `IP ${e.ip}`].filter(Boolean).join(", ") || "-", x: 302, w: W - 302, c: MUTE }]));
  head("문서 지문 (SHA-256)"); pair("보낸 원본", j.hash, 8.5); pair("서명본", body, 8.5); row([{ t: "지문은 파일이 한 글자라도 바뀌면 달라지는 값입니다. 이 쪽까지 포함한 최종 완료본의 지문은 파일 안에 적을 수 없어 사인함의 문서 화면에 보관합니다.", x: 0, w: W, c: MUTE, size: 9 }], false);
}
