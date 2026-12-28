import type { Metadata } from "next";
export const metadata: Metadata = { title: "저장하는 정보" };
export default function Privacy() {
  return <div className="nar"><div className="head"><h1>저장하는 정보</h1></div><section className="card stack text">
    <h2>로그인할 때</h2><p>고른 로그인 방법에서 이름, 이메일, 프로필 사진을 받아요. 방법에 따라 이메일이나 사진은 없을 수 있어요. 이 로그인은 같은 운영자의 다른 앱과 함께 써요.</p>
    <h2>사인함에 저장하는 것</h2><p>마이에 적은 이름과 회사, 직접 만든 서명 그림이에요. 본인만 읽고 바꿀 수 있어요.</p>
    <p>올린 계약서 PDF와 문서 이름, 서명자의 이름, 회사, 메일, 서명 칸 자리도 저장해요. 계약서는 공개되지 않는 곳에 두고, 올린 사람과 서명 링크를 받아 확인 코드를 넣은 사람만 열 수 있어요.</p>
    <p>서명할 때는 서명 그림, 동의한 시각, 접속한 IP와 기기 정보를 감사 기록으로 남겨요. 누가 언제 서명했는지 보여 주는 데만 써요.</p>
    <h2>저장하지 않는 것</h2><p>주민등록번호, 카드와 계좌 번호는 받지 않아요.</p>
    <h2>지우는 방법</h2><p>마이의 &lsquo;저장한 내용 지우기&rsquo;를 누르면 이름, 회사, 서명과 계약서, 올린 파일, 감사 기록이 바로 지워져요. 계약서 하나만 지우려면 문서에서 골라 지워 주세요.</p>
  </section></div>;
}
