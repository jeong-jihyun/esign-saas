import { koreaTime as at, type Doc, type Signer } from "./doc.ts";
/** 로그인하기 전에 둘러보는 예시. 이름과 회사는 모두 지어낸 것이다. */
const me = (x: Partial<Signer> = {}): Signer => ({ name: "박서윤", org: "우리 회사", me: true, step: "wait", ...x });
export function sampleDocs(now = new Date()): Doc[] {
  const t = (d: number, h = 0, m = 0, s = 0) => at(d, h, m, s, now), due = (d: number) => t(d, 23, 59, 59);
  return [
    { id: "1", title: "홈페이지 유지보수 용역 계약서", order: "seq", status: "going", due: due(2), cc: "이민지 (경리)", signers: [me({ step: "signed", at: t(-5, 14, 2, 31) }), { name: "김도윤", org: "한빛디자인", step: "viewed", at: t(-4, 9, 40, 5) }], log: [{ what: "보냄", who: "박서윤", at: t(-5, 13, 58, 10) }, { what: "서명", who: "박서윤", at: t(-5, 14, 2, 31), more: "로그인 확인" }, { what: "코드 확인", who: "김도윤", at: t(-4, 9, 39, 42), more: "메일 코드, 전자서명 동의" }, { what: "열람", who: "김도윤", at: t(-4, 9, 40, 5) }, { what: "자동 알림", who: "김도윤", at: t(-3, 9) }] },
    { id: "2", title: "비밀유지계약서 (오름랩)", order: "seq", status: "going", due: due(5), cc: "", signers: [me({ step: "signed", at: t(-2, 11, 20, 8) }), { name: "정하늘", org: "오름랩", step: "sent" }], log: [{ what: "보냄", who: "박서윤", at: t(-2, 11, 18, 3) }, { what: "서명", who: "박서윤", at: t(-2, 11, 20, 8), more: "로그인 확인" }] },
    { id: "3", title: "근로계약서 (최하린)", order: "seq", status: "going", due: due(6), cc: "", signers: [me({ step: "sent" }), { name: "최하린", org: "직원", step: "wait" }], log: [{ what: "보냄", who: "박서윤", at: t(-1, 16, 5, 44) }] },
    { id: "4", title: "사진 촬영 계약서 (늘봄)", order: "seq", status: "done", due: due(-6), cc: "", signers: [me({ step: "signed", at: t(-12, 10, 3, 2) }), { name: "오지훈", org: "늘봄스튜디오", step: "signed", at: t(-11, 18, 44, 20) }], log: [{ what: "보냄", who: "박서윤", at: t(-12, 10, 1, 0) }, { what: "서명", who: "박서윤", at: t(-12, 10, 3, 2), more: "로그인 확인" }, { what: "서명", who: "오지훈", at: t(-11, 18, 44, 20), more: "메일 코드 확인" }, { what: "완료", who: "시스템", at: t(-11, 18, 44, 22) }] },
    { id: "5", title: "물품 공급 계약서 (새봄상사)", order: "seq", status: "declined", due: due(-1), cc: "", why: "2쪽 단가를 다시 확인해 주세요", signers: [me({ step: "signed", at: t(-6, 9) }), { name: "한소라", org: "새봄상사", step: "declined", at: t(-5, 15, 12, 9) }], log: [{ what: "보냄", who: "박서윤", at: t(-6, 8, 58) }, { what: "서명", who: "박서윤", at: t(-6, 9), more: "로그인 확인" }, { what: "거절", who: "한소라", at: t(-5, 15, 12, 9), more: "2쪽 단가를 다시 확인해 주세요" }] },
    { id: "6", title: "강의 위탁 계약서 (윤서준)", order: "seq", status: "expired", due: due(-3), cc: "", signers: [me({ step: "signed", at: t(-10, 9) }), { name: "윤서준", org: "강사", step: "sent" }], log: [{ what: "보냄", who: "박서윤", at: t(-10, 8, 58) }, { what: "서명", who: "박서윤", at: t(-10, 9), more: "로그인 확인" }, { what: "만료", who: "시스템", at: due(-3) }] },
  ];
}
export const TEMPLATES = [{ title: "용역 계약서", roles: "우리 대표, 거래처" }, { title: "비밀유지계약서", roles: "우리 대표, 상대 회사" }, { title: "근로계약서", roles: "대표, 직원" }];
