const SHAPES = {
  library: <><rect x="4" y="5" width="11" height="15" rx="2" /><path d="M9 2h9a2 2 0 0 1 2 2v12" /></>,
  recycle: <path d="M20 11A8 8 0 0 0 6 6.5L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14 4.5l2-2M20 20v-4.5h-4.5" />,
  collections: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  add: <path d="M12 5v14M5 12h14" />,
  back: <path d="M15 5l-7 7 7 7" />,
  forward: <path d="M9 5l7 7-7 7" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  image: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 16l5-4 4 3 4-5 5 5" /></>,
  next: <path d="M5 12h14M13 6l6 6-6 6" />,
};

export const Shape = ({ name }) => SHAPES[name];

export default function Icon({ name }) {
  return <svg className="i" viewBox="0 0 24 24" aria-hidden="true">{SHAPES[name]}</svg>;
}
