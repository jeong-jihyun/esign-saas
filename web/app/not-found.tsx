import Link from "next/link";
export default function NotFound() { return <div className="nar"><div className="empty stack"><h2>없는 화면이에요</h2><p className="mu">주소가 바뀌었거나 잘못 적혔을 수 있어요.</p><Link className="btn" href="/">홈으로</Link></div></div>; }
