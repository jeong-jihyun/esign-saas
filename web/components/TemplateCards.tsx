import { TEMPLATES } from "@/lib/sample";
import { Cover, Photo, type PhotoName } from "./art";
const PIC: [PhotoName, string][] = [["service", "서류를 보며 이야기하는 두 사람"], ["nda", "회의실에서 악수하는 두 사람"], ["work", "새 직원을 맞이하는 카페 사장님"]];
export const TemplateCards = () => <div className="g3">{TEMPLATES.map((t, i) => <div className="card tc" key={t.title}><Photo name={PIC[i][0]} alt={PIC[i][1]} fallback={<Cover k={i} />} /><div><h3>{t.title}</h3><p className="s mu">{t.roles}</p></div></div>)}</div>;
