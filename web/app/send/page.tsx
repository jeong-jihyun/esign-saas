import { Icon, type IconName } from "@/components/icons";
import { Cover, Photo } from "@/components/art";
const STEPS: [IconName, string, string][] = [["up", "계약서 올리기", "PDF를 올리고 이름을 적어요"], ["my", "서명자 정하기", "이름과 메일, 서명 순서를 정해요"], ["pen", "서명 칸 놓기", "계약서 위 원하는 자리를 눌러요"], ["send", "링크 보내기", "상대는 가입 없이 휴대폰으로 서명해요"]];
export default function Send() {
  return <div className="nar"><div className="head"><h1>보내기</h1></div><div className="stack">
    <div className="card tc"><Photo name="sign" alt="휴대폰에 손가락으로 서명하는 손" fallback={<Cover k={0} />} /><div><h2>지금 만들고 있어요</h2><p className="mu">다음 단계에서 계약서를 올리고 서명 칸을 놓을 수 있어요. 순서는 이렇게 됩니다.</p></div></div>
    {STEPS.map(([icon, t, s], i) => <div className="card row" key={t}><span className="art"><Icon name={icon} /></span><div><h3>{i + 1}. {t}</h3><p className="s mu">{s}</p></div></div>)}
  </div></div>;
}
