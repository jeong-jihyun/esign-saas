"use client";
import Link from "next/link";
export default function Broken({ reset }: { reset: () => void }) { return <div className="nar"><div className="empty stack" role="alert"><h2>화면을 여는 중에 문제가 생겼어요</h2><p className="mu">저장한 내용은 그대로예요. 다시 열어 보세요.</p><button className="btn" onClick={reset}>다시 열기</button><Link className="btn b2" href="/">홈으로</Link></div></div>; }
