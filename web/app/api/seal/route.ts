import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { KEY, URL_ } from "@/lib/config";
import { makeFinal, type Job } from "@/lib/seal";
/** 완료본 만들기. Supabase 서버가 한 번만 쓰는 열쇠와 함께 부른다. 여기에는 비밀 값이 없고, 열쇠가 맞아야만 자료를 받는다. */
export const maxDuration = 60;
const ask = (body: object) => fetch(`${URL_}/functions/v1/sainham`, { method: "POST", headers: { "content-type": "application/json", apikey: KEY }, body: JSON.stringify(body), cache: "no-store" }).then((r) => r.json());
const font = (n: string) => readFile(path.join(process.cwd(), "node_modules/pretendard/dist/public/static/alternative", `Pretendard-${n}.ttf`));
export async function POST(req: Request) {
  try {
    const { id, key } = await req.json(); if (!/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-f]{48}$/.test(key)) return Response.json({ ok: false }, { status: 400 });
    const j = await ask({ a: "job", id, key }); if (!j.ok) return Response.json({ ok: false }, { status: 403 });
    const file = await fetch(j.url, { cache: "no-store" }); if (!file.ok) throw new Error("원본 받기 " + file.status);
    const f = await makeFinal(new Uint8Array(await file.arrayBuffer()), j.job as Job, { regular: await font("Regular"), bold: await font("Bold") }, (b) => createHash("sha256").update(b).digest("hex"));
    const up = await fetch(j.upload, { method: "PUT", headers: { "content-type": "application/pdf", "x-upsert": "true" }, body: f.bytes as BodyInit }); if (!up.ok) throw new Error("완료본 올리기 " + up.status);
    const end = await ask({ a: "sealed", id, key, body: f.body, final: f.final, size: f.bytes.length }); return Response.json({ ok: !!end.ok });
  } catch (e) { console.error("완료본 만들기 실패", (e as Error).message); return Response.json({ ok: false }, { status: 500 }); }
}
