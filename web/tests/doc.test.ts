import test from "node:test";
import assert from "node:assert/strict";
import { badge, daysLeft, dueBadge, find, koreaTime, summary, timeText, turn } from "../lib/doc.ts";
import { sampleDocs } from "../lib/sample.ts";
const now = new Date("2026-12-15T10:00:00+09:00"), docs = sampleDocs(now), by = (id: string) => docs.find((d) => d.id === id)!;
test("기한은 한국 날짜로 센다", () => {
  assert.equal(daysLeft(new Date("2026-12-17T23:59:59+09:00"), now), 2);
  assert.equal(daysLeft(new Date("2026-12-16T00:00:00+09:00"), new Date("2026-12-15T23:59:59+09:00")), 1);
  assert.equal(koreaTime(2, 23, 59, 59, now).toISOString(), "2026-12-17T14:59:59.000Z");
  assert.equal(timeText(new Date("2026-12-10T14:02:31+09:00")), "12월 10일 14:02:31");
});
test("상태 글자", () => {
  assert.deepEqual(badge(by("1"), now), { text: "만료 임박", tone: "wa" }); assert.equal(dueBadge(by("1"), now), "D-2");
  assert.equal(badge(by("2"), now).text, "서명 중"); assert.equal(badge(by("4"), now).text, "완료"); assert.equal(dueBadge(by("4"), now), "");
  assert.equal(dueBadge({ ...by("1"), due: koreaTime(0, 23, 59, 59, now) }, now), "오늘까지");
});
test("순서대로면 맨 앞 한 명, 동시에면 남은 모두", () => {
  assert.deepEqual(turn(by("3")).map((x) => x.name), ["박서윤"]); assert.equal(turn({ ...by("3"), order: "all" }).length, 2);
  assert.deepEqual(turn(by("5")), []); assert.equal(summary(by("3")), "내가 서명할 차례예요"); assert.equal(summary(by("1")), "김도윤 님이 열어 봤어요");
});
test("찾기와 순서", () => {
  assert.deepEqual(find(docs, "going", "").map((d) => d.id), ["1", "2", "3"]); assert.deepEqual(find(docs, "going", " 한빛 ").map((d) => d.id), ["1"]);
  assert.equal(find(docs, "stopped", "").length, 2); assert.equal(find(docs, "done", "없는말").length, 0);
});
