import type { Metadata } from "next";
export const metadata: Metadata = { title: "저장하는 정보" };
export default function Privacy() {
  return <div className="nar"><div className="head"><h1>저장하는 정보</h1></div><section className="card stack text">
    <h2>로그인할 때</h2><p>고른 로그인 방법에서 이름, 이메일, 프로필 사진을 받아요. 방법에 따라 이메일이나 사진은 없을 수 있어요. 이 로그인은 같은 운영자의 다른 앱과 함께 써요.</p>
    <h2>사인함에 저장하는 것</h2><p>마이에 적은 이름과 회사, 직접 만든 서명 그림이에요. 본인만 읽고 바꿀 수 있어요.</p>
    <h2>저장하지 않는 것</h2><p>주민등록번호, 카드와 계좌 번호는 받지 않아요.</p>
    <h2>지우는 방법</h2><p>마이의 &lsquo;저장한 내용 지우기&rsquo;를 누르면 이름, 회사, 서명이 바로 지워져요.</p>
  </section></div>;
}
