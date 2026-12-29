"use client";
import { useEffect, useSyncExternalStore } from "react";
import { eraseMine, sb, useAccount } from "./account";
import { call } from "./api";
import { clearTpls } from "./templates";
import { newId, type Draft, type Row } from "./draft";
/** 내 계약서. 작성 중인 것은 여기서 고치고, 보낸 것은 서버(lib/api.ts)만 바꾼다. 표는 sign_docs, 원본 파일은 비공개 저장소 sign-docs/<내 번호>/ */
const COLS = "id,title,file_name,file_path,file_size,file_hash,pages,ord,cc,days,message,remind,signers,fields,updated_at", MORE = ",status,from_name,due_at,ended_at,why,body_hash,final_hash,sealed_at,sign_copies(name,email,mail_ok,got_at),sign_signers(id,no,me,name,org,email,step,step_at,mail_ok),sign_events(id,at,what,who,more,ip_head)", BOX = "sign-docs";
type State = { who: string; list: Row[] | null; fail: boolean };
const NONE: State = { who: "", list: null, fail: false };
let now = NONE, when = 0; const subs = new Set<() => void>();
const put = (x: State) => { now = x; subs.forEach((f) => f()); };
export async function loadDrafts(who: string) {
  when = Date.now(); put({ who, list: now.who === who ? now.list : null, fail: false });
  const r = await (await sb()).from("sign_docs").select(COLS + MORE).order("updated_at", { ascending: false }).then((x) => x, () => null);
  if (now.who === who) put(r && !r.error ? { who, list: r.data as unknown as Row[], fail: false } : { ...now, fail: !now.list });
}
/** 다른 앱에 다녀오면 그사이 누가 서명했는지 다시 본다 */
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (!document.hidden && now.who && Date.now() - when > 8000) void loadDrafts(now.who); });
export function useDrafts() {
  const a = useAccount(), who = a.step === "in" ? a.me!.id : "", s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => NONE);
  useEffect(() => { if (who && now.who !== who) void loadDrafts(who); }, [who]);
  return s.who === who && who ? s : NONE;
}
const FULL = "보관할 수 있는 계약서 수를 다 썼어요. 문서에서 안 쓰는 것을 지워 주세요", NET = "저장하지 못했어요. 인터넷 연결을 확인해 주세요";
const why = (e: { message?: string }) => /row-level security/i.test(e.message ?? "") ? FULL : NET;
const BLANK = { status: "draft" as const, from_name: "", due_at: null, ended_at: null, why: "", body_hash: null, final_hash: null, sealed_at: null, sign_copies: [], sign_signers: [], sign_events: [] };
const only = (d: Draft) => Object.fromEntries(COLS.split(",").map((k) => [k, d[k as keyof Draft]])) as Draft;
/** 새 파일이 있으면 먼저 올리고, 문서를 저장한 뒤 예전 파일을 지운다. 실패하면 이유를 돌려준다. */
export async function saveDraft(d: Draft, file?: Uint8Array): Promise<{ d: Draft; err: string }> {
  const c = await sb(), who = now.who, old = now.list?.find((x) => x.id === d.id), box = c.storage.from(BOX); let next = { ...only(d), title: d.title.trim().slice(0, 100) || "이름 없는 계약서" };
  if (file) {
    const path = `${who}/${crypto.randomUUID()}.pdf`, up = await box.upload(path, new Blob([file as BlobPart], { type: "application/pdf" }), { contentType: "application/pdf" });
    if (up.error) return { d, err: why(up.error) };
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", file as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");
    next = { ...next, file_path: path, file_hash: hash, file_size: file.length };
  }
  next.updated_at = new Date().toISOString();
  const { id, ...rest } = next, { data, error } = old ? await c.from("sign_docs").update(rest).eq("id", id).select("id") : await c.from("sign_docs").insert(next).select("id");
  if (error || !data?.length) { if (file) void box.remove([next.file_path]); return { d, err: error ? why(error) : "다른 곳에서 지운 계약서예요. 새로 만들어 주세요" }; }
  if (file && old) void box.remove([old.file_path]);
  if (now.who === who) put({ ...now, list: [{ ...BLANK, ...next }, ...(now.list ?? []).filter((x) => x.id !== id)] });
  return { d: { ...next, title: d.title }, err: "" };
}
export async function readFile(d: { file_path: string }): Promise<Uint8Array | null> {
  const { data } = await (await sb()).storage.from(BOX).download(d.file_path);
  return data ? new Uint8Array(await data.arrayBuffer()) : null;
}
export async function dropDraft(d: Draft): Promise<boolean> {
  const c = await sb(), { data, error } = await c.from("sign_docs").delete().eq("id", d.id).select("id");
  if (error || !data) return false;
  void c.storage.from(BOX).remove([d.file_path]);
  put({ ...now, list: (now.list ?? []).filter((x) => x.id !== d.id) });
  return true;
}
/** 보낸 뒤 끝난 계약서를 지운다. 안 되면 이유를 돌려준다 */
export async function dropSent(id: string): Promise<string> {
  const r = await call({ a: "drop", id }); if (!r.ok) return r.msg;
  put({ ...now, list: (now.list ?? []).filter((x) => x.id !== id) }); return "";
}
/** 끝난 계약서를 본떠 새로 작성한다. 원본은 그대로 둔다 */
export async function copyDoc(id: string): Promise<{ id: string; err: string }> {
  const d = now.list?.find((x) => x.id === id), file = d && (await readFile(d)); if (!d || !file) return { id: "", err: "계약서를 불러오지 못했어요. 인터넷 연결을 확인해 주세요" };
  const next = { ...d, id: newId() }, r = await saveDraft(next, file); return { id: next.id, err: r.err };
}
/** 내 계약서와 파일, 이름, 회사, 서명을 모두 지운다. 안 되면 이유를 돌려준다 */
export async function eraseAll(who: string): Promise<string> {
  const r = await call({ a: "erase" }); if (!r.ok) return r.msg;
  put({ who, list: [], fail: false }); clearTpls(); return (await eraseMine()) ? "" : "지우지 못했어요. 잠시 뒤 다시 해 주세요";
}
