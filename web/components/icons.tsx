const P = {
  home: <><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></>,
  docs: <><path d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/></>,
  send: <><path d="M4 12l16-8-6 16-3-7z"/></>,
  tpl: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></>,
  my: <><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></>,
  back: <><path d="M15 18l-6-6 6-6"/></>,
  up: <><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></>,
  next: <><path d="M9 5l7 7-7 7"/></>,
  pen: <><path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4"/></>,
  redo: <><path d="M20 12a8 8 0 1 1-2.500-5.800"/><path d="M20 3v5h-5"/></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/></>,
};
export type IconName = keyof typeof P;
export const Icon = ({ name }: { name: IconName }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true">{P[name]}</svg>;
