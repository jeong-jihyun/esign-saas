import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = { title: { default: "사인함 | 계약서, 링크 하나로 서명까지", template: "%s | 사인함" }, description: "계약서를 올려 링크로 보내면, 상대는 가입 없이 휴대폰으로 서명해요." };
export const viewport: Viewport = { themeColor: "#EAF5FA", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="ko"><body><Shell>{children}</Shell></body></html>; }
