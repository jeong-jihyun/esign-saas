/** 문서 규칙. 화면과 떼어 두어 npm test로 확인한다. */
export type SignerStep = "wait" | "sent" | "viewed" | "signed" | "declined";
export type Signer = { id?: string; mailOk?: boolean | null; name: string; org: string; me?: boolean; step: SignerStep; at?: Date };
export type Status = "draft" | "going" | "done" | "declined" | "expired" | "void";
export type Log = { what: string; who: string; at: Date; more?: string };
export type Doc = { id: string; title: string; order: "seq" | "all"; status: Status; due: Date; cc: string; why?: string; note?: string; remind?: boolean; final?: { file: string; body: string; final: string; copies: { name: string; email: string; ok: boolean | null; got: boolean }[] }; signers: Signer[]; log: Log[] };

const ZONE = "Asia/Seoul";
/** 한국 날짜로 며칠째인지. 보는 기기의 시간대와 상관없이 같다. */
const dayNo = (d: Date) => Math.floor((d.getTime() + 9 * 3600e3) / 864e5);
export const daysLeft = (due: Date, now = new Date()) => dayNo(due) - dayNo(now);
export const dayText = (d: Date) => new Intl.DateTimeFormat("ko-KR", { timeZone: ZONE, month: "long", day: "numeric" }).format(d);
/** 계약서 날짜 칸에 적는 모양: 2026. 12. 29. */
export const dateText = (d: Date) => new Intl.DateTimeFormat("ko-KR", { timeZone: ZONE, year: "numeric", month: "numeric", day: "numeric" }).format(d);
export const timeText = (d: Date) => `${dayText(d)} ${new Intl.DateTimeFormat("ko-KR", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(d)}`;
/** 오늘부터 n일 뒤 한국 시각 */
export const koreaTime = (days: number, h = 0, m = 0, s = 0, now = new Date()) => new Date((dayNo(now) + days) * 864e5 - 9 * 3600e3 + (h * 3600 + m * 60 + s) * 1000);

/** 지금 서명할 사람. 순서대로면 맨 앞 한 명, 동시에면 남은 모두. */
export function turn(d: Doc): Signer[] {
  if (d.status !== "going") return [];
  const left = d.signers.filter((x) => x.step !== "signed");
  return d.order === "seq" ? left.slice(0, 1) : left;
}
export const signedCount = (d: Doc) => d.signers.filter((x) => x.step === "signed").length;
export type Tone = "in" | "wa" | "ok" | "da" | "no";
export function badge(d: Doc, now = new Date()): { text: string; tone: Tone } {
  if (d.status === "draft") return { text: "작성 중", tone: "no" };
  if (d.status === "done") return { text: "완료", tone: "ok" };
  if (d.status === "declined") return { text: "거절", tone: "da" };
  if (d.status === "expired") return { text: "만료", tone: "da" };
  if (d.status === "void") return { text: "취소", tone: "no" };
  return daysLeft(d.due, now) <= 2 ? { text: "만료 임박", tone: "wa" } : { text: "서명 중", tone: "in" };
}
export const dueBadge = (d: Doc, now = new Date()) => { if (d.status !== "going") return ""; const n = daysLeft(d.due, now); return n > 0 ? `D-${n}` : "오늘까지"; };
export function summary(d: Doc): string {
  if (d.status === "draft") return d.note ?? "";
  if (d.status === "done") return `${d.signers.length}명 모두 서명했어요`;
  if (d.status === "declined") return "상대가 거절했어요";
  if (d.status === "expired") return "기한이 지났어요";
  if (d.status === "void") return "보내기를 취소했어요";
  const t = turn(d)[0];
  return !t ? "" : t.me ? "내가 서명할 차례예요" : `${t.name} 님이 ${t.step === "viewed" ? "열어 봤어요" : "아직 안 열었어요"}`;
}
export type Filter = "draft" | "going" | "done" | "stopped";
export const inFilter = (d: Doc, f: Filter) => f === "stopped" ? ["declined", "expired", "void"].includes(d.status) : d.status === f;
export const find = (docs: Doc[], f: Filter, q: string) => { const w = q.trim().toLowerCase(); return docs.filter((d) => inFilter(d, f) && [d.title, ...d.signers.flatMap((x) => [x.name, x.org])].join(" ").toLowerCase().includes(w)).sort((a, b) => +a.due - +b.due); };
