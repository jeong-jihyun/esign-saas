import type { Metadata } from "next";
export const metadata: Metadata = { title: "계약서 서명", description: "받은 계약서를 읽고 서명해요.", openGraph: { siteName: "사인함", images: ["/opengraph-image.png"], title: "계약서 서명 요청", description: "눌러서 계약서를 읽고 서명해 주세요. 가입하지 않아도 돼요." }, robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
