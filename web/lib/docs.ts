"use client";
import { useMemo } from "react";
import { useAccount } from "./account";
import { toDoc, toSent } from "./draft";
import { useDrafts } from "./drafts";
import type { Doc } from "./doc";
import { sampleDocs } from "./sample";
/** 로그인 전에는 예시, 로그인하면 내 문서 */
export function useDocs(): { docs: Doc[]; sample: boolean; ready: boolean; fail: boolean } {
  const { step } = useAccount(), sample = step === "out", { list, fail } = useDrafts();
  return { docs: useMemo(() => (sample ? sampleDocs() : (list ?? []).map((d) => (d.status === "draft" ? toDoc(d) : toSent(d)))), [sample, list]), sample, ready: step === "out" || (step === "in" && !!list), fail };
}
