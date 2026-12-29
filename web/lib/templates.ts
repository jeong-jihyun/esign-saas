"use client";
import { useEffect, useSyncExternalStore } from "react";
import { sb, useAccount } from "./account";
import { fromTpl, newId, type Draft, type Role, type Tpl } from "./draft";
import { readFile, saveDraft } from "./drafts";
/** 내 서식. 표는 sign_templates, 파일은 계약서와 같은 비공개 저장소에 따로 복사해 둔다 */
const COLS = "id,title,file_name,file_path,file_size,file_hash,pages,ord,days,message,remind,roles,fields,used,used_at", BOX = "sign-docs";
type State = { who: string; list: Tpl[] | null; fail: boolean };
const NONE: State = { who: "", list: null, fail: false };
let now = NONE; const subs = new Set<() => void>();
const put = (x: State) => { now = x; subs.forEach((f) => f()); };
export const clearTpls = () => put({ ...now, list: now.list && [] });
export async function loadTpls(who: string) {
  put({ who, list: now.who === who ? now.list : null, fail: false });
  const r = await (await sb()).from("sign_templates").select(COLS).order("created_at", { ascending: false }).then((x) => x, () => null);
  if (now.who === who) put(r && !r.error ? { who, list: r.data as unknown as Tpl[], fail: false } : { ...now, fail: !now.list });
}
export function useTpls() {
  const a = useAccount(), who = a.step === "in" ? a.me!.id : "", s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => NONE);
  useEffect(() => { if (who && now.who !== who) void loadTpls(who); }, [who]);
  return s.who === who && who ? s : NONE;
}
const NET = "저장하지 못했어요. 인터넷 연결을 확인해 주세요", LOST = "파일을 불러오지 못했어요. 인터넷 연결을 확인해 주세요";
/** 계약서를 서식으로 저장한다. 안 되면 이유를 돌려준다 */
export async function saveTpl(who: string, d: Draft, title: string, roles: Role[]): Promise<string> {
  const file = await readFile(d).catch(() => null); if (!file) return LOST;
  const c = await sb(), path = `${who}/tpl-${crypto.randomUUID()}.pdf`, box = c.storage.from(BOX), full = (m = "") => /row-level security/i.test(m) ? "서식은 20개까지, 파일은 계약서와 합쳐 60개까지 보관할 수 있어요. 안 쓰는 것을 지워 주세요" : NET;
  const up = await box.upload(path, new Blob([file as BlobPart], { type: "application/pdf" }), { contentType: "application/pdf" }); if (up.error) return full(up.error.message);
  const t = { id: newId(), title: title.trim().slice(0, 100), file_name: d.file_name, file_path: path, file_size: d.file_size, file_hash: d.file_hash, pages: d.pages, ord: d.ord, days: d.days, message: d.message, remind: d.remind, roles, fields: d.fields };
  const { error } = await c.from("sign_templates").insert(t); if (error) { void box.remove([path]); return full(error.message); }
  if (now.who === who) put({ ...now, list: [{ ...t, used: 0, used_at: null }, ...(now.list ?? [])] }); else void loadTpls(who); return "";
}
/** 서식으로 새 계약서를 만든다. 파일을 복사하므로 나중에 서식을 지워도 계약서는 그대로다 */
export async function startTpl(t: Tpl, me: { name: string; org: string; email: string }): Promise<{ id: string; err: string }> {
  const file = await readFile(t).catch(() => null); if (!file) return { id: "", err: LOST };
  const d = fromTpl(t, me), r = await saveDraft(d, file); if (r.err) return { id: "", err: r.err };
  const used = t.used + 1, used_at = new Date().toISOString(); put({ ...now, list: (now.list ?? []).map((x) => (x.id === t.id ? { ...x, used, used_at } : x)) });
  void (await sb()).from("sign_templates").update({ used, used_at }).eq("id", t.id).then(() => {}, () => {}); return { id: d.id, err: "" };
}
export async function renameTpl(t: Tpl, title: string): Promise<boolean> {
  const { data, error } = await (await sb()).from("sign_templates").update({ title }).eq("id", t.id).select("id"); if (error || !data?.length) return false;
  put({ ...now, list: (now.list ?? []).map((x) => (x.id === t.id ? { ...x, title } : x)) }); return true;
}
export async function dropTpl(t: Tpl): Promise<boolean> {
  const c = await sb(), { data, error } = await c.from("sign_templates").delete().eq("id", t.id).select("id"); if (error || !data) return false;
  void c.storage.from(BOX).remove([t.file_path]); put({ ...now, list: (now.list ?? []).filter((x) => x.id !== t.id) }); return true;
}
