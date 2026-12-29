import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { Shell } from "@/components/Shell";

const DESC = "계약서를 올려 링크로 보내면, 상대는 가입 없이 휴대폰으로 서명해요.";
export const metadata: Metadata = { title: { default: "사인함 | 계약서, 링크 하나로 서명까지", template: "%s | 사인함" }, description: DESC, metadataBase: new URL("https://sainham.vercel.app"), openGraph: { siteName: "사인함", locale: "ko_KR", type: "website", title: "사인함 | 계약서, 링크 하나로 서명까지", description: DESC }, appleWebApp: { title: "사인함" }, formatDetection: { telephone: false } };
export const viewport: Viewport = { themeColor: "#EAF5FA", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="ko"><body><Shell>{children}</Shell></body></html>; }
