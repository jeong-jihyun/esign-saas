// PDF 도구가 쓰는 일꾼 파일과 글꼴 자료를 public/pdfjs로 옮긴다. 한글 글꼴이 안 들어 있는 PDF도 보이게 한다.
import fs from "node:fs";
const from = "node_modules/pdfjs-dist/", to = "public/pdfjs/";
fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true });
for (const d of ["cmaps", "standard_fonts", "wasm", "iccs"]) fs.cpSync(from + d, to + d, { recursive: true });
fs.copyFileSync(from + "legacy/build/pdf.worker.min.mjs", to + "pdf.worker.min.mjs");
