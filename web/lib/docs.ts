"use client";
import { useMemo } from "react";
import { useAccount } from "./account";
import type { Doc } from "./doc";
import { sampleDocs } from "./sample";
/** 로그인 전에는 예시, 로그인하면 내 문서. 내 문서는 2단계(보내기)에서 저장을 붙인다. */
export function useDocs(): { docs: Doc[]; sample: boolean; ready: boolean } {
  const { step } = useAccount(), sample = step === "out";
  return { docs: useMemo(() => (sample ? sampleDocs() : []), [sample]), sample, ready: step === "out" || step === "in" };
}
