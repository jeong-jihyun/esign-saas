import type { Metadata } from "next";
export const metadata: Metadata = { title: "완료본 받기", description: "서명이 끝난 계약서를 내려받아요.", openGraph: { siteName: "사인함", images: ["/opengraph-image.png"], title: "계약서 완료본", description: "서명이 끝난 계약서 PDF를 받아 주세요." }, robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
