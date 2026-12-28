/** 로고와 그림. 무늬는 서명 줄과 도장 원만 쓴다. */
export const Logo = () => <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#3E8FF0"/><stop offset="1" stopColor="#35BD9B"/></linearGradient></defs><rect width="40" height="40" rx="12" fill="url(#lg)"/><path d="M9 21c3-9 6-9 6-3s3 4 5 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round"/><path d="M9 30h22" stroke="#fff" strokeWidth="3" strokeLinecap="round"/><circle cx="28" cy="15" r="5" fill="#CFE4FF"/></svg>;
/** 사진. public/photos에 있다(1:1 하나, 3:2 다섯). at은 잘릴 때 남길 자리. ChatGPT로 만든 가상의 인물이다. */
const PHOTOS = { hello: [720, 720, "50% 35%"], service: [960, 640, "50% 30%"], nda: [960, 640, "50% 35%"], work: [960, 640, "50% 30%"], sign: [1200, 800, "50% 55%"], done: [1200, 800, "50% 25%"] } as const;
export type PhotoName = keyof typeof PHOTOS;
export const Photo = ({ name, alt, soon }: { name: PhotoName; alt: string; soon?: boolean }) => { const [w, h, at] = PHOTOS[name]; return <img src={`/photos/${name}.webp`} width={w} height={h} alt={alt} style={{ objectPosition: at }} decoding="async" loading={soon ? "eager" : "lazy"} />; };
