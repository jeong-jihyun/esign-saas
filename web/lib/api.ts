"use client";
import { hadLogin, KEY, sb, URL_ } from "./account";
/** 서버(Edge Function sainham)에 묻는다. as가 "me"면 로그인한 사람은 로그인한 채로 */
export type Reply<T> = ({ ok: true } & T) | { ok: false; msg: string; state?: string; again?: boolean };
export async function call<T = object>(body: object, as: "me" | "guest" = "me"): Promise<Reply<T>> {
  try {
    const t = as === "me" && hadLogin() ? (await (await sb()).auth.getSession()).data.session?.access_token : "";
    const r = await fetch(`${URL_}/functions/v1/sainham`, { method: "POST", headers: { "content-type": "application/json", apikey: KEY, ...(t && { authorization: `Bearer ${t}` }) }, body: JSON.stringify(body) }), x = await r.json();
    return typeof x?.ok === "boolean" ? x : { ok: false, msg: "잠시 문제가 생겼어요. 조금 뒤 다시 해 주세요" };
  } catch { return { ok: false, msg: "서버와 연결하지 못했어요. 인터넷 연결을 확인해 주세요" }; }
}
