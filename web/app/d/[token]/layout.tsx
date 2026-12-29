import type { Metadata } from "next";
export const metadata: Metadata = { title: "완료본 받기", description: "서명이 끝난 계약서를 내려받아요.", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
