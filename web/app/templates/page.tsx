import type { Metadata } from "next";
import { TemplateCards } from "@/components/TemplateCards";
export const metadata: Metadata = { title: "서식" };
export default function Templates() { return <div className="sec"><div><h1>서식</h1><p className="mu">자주 쓰는 계약서와 서명 칸 자리를 저장해 두고, 사람만 바꿔 보내요.</p></div><p className="note">아래는 예시예요. 내 서식 저장은 아직 만들고 있어요.</p><TemplateCards /></div>; }
