import type { ReactNode } from "react";

export type NavIconProps = { active?: boolean };
export type NavIcon = (props: NavIconProps) => ReactNode;

// Иконкаҳои меню дар майдони 24×24. filled: шакли фаъол пур мешавад.
function Svg({
  filled = false,
  width = 2,
  children,
}: {
  filled?: boolean;
  width?: number;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`size-6 ${filled ? "fill-ink" : "fill-none"}`}
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
// Тафсили дохили шакли пур ранги заминаро мегирад, вагарна дида намешавад.
const detail = (active?: boolean) => (active ? "stroke-bg" : undefined);

export const GlyphIcon = () => (
  <Svg>
    <rect x="2" y="2" width="20" height="20" rx="6" />
    <circle cx="12" cy="12" r="4.6" />
    <circle cx="17.85" cy="6.1" r="1.3" className="fill-ink" stroke="none" />
  </Svg>
);

// Дари хонаи пур васеътар аст, зеро канораи он аз ду тараф ғафс мешавад.
export const HomeIcon = ({ active }: NavIconProps) => (
  <Svg filled={active}>
    <path
      d={
        active
          ? "M8 22H4a2 2 0 0 1-2-2v-8.6c0-.7.3-1.3.8-1.8l7.8-7a2 2 0 0 1 2.8 0l7.8 7c.5.5.8 1.1.8 1.8V20a2 2 0 0 1-2 2h-4v-6a4 4 0 0 0-8 0z"
          : "M9 22H4a2 2 0 0 1-2-2v-8.6c0-.7.3-1.3.8-1.8l7.8-7a2 2 0 0 1 2.8 0l7.8 7c.5.5.8 1.1.8 1.8V20a2 2 0 0 1-2 2h-5v-7a3 3 0 0 0-6 0z"
      }
    />
  </Svg>
);

export const ReelsIcon = ({ active }: NavIconProps) => (
  <Svg filled={active}>
    <rect x="3" y="1.5" width="17" height="21" rx="6" />
    {active ? (
      <path className="fill-bg stroke-bg" d="M9 9.1v5.8l5.2-2.9z" />
    ) : (
      <path d="M8.2 8.3v7.4L15 12z" />
    )}
  </Svg>
);

export const MessagesIcon = ({ active }: NavIconProps) => (
  <Svg filled={active}>
    <path d="M4.3 3h15.4a2.4 2.4 0 0 1 2.1 3.6l-8 13.6a2.2 2.2 0 0 1-4-.6L7.8 12 2.6 7.1A2.4 2.4 0 0 1 4.3 3z" />
    <path className={detail(active)} d="m7.8 12 7.8-4.4" />
  </Svg>
);

// Ҷустуҷӯ шакли пур надорад: фаъолаш ғафстар аст.
export const SearchIcon = ({ active }: NavIconProps) => (
  <Svg width={active ? 3 : 2}>
    <circle cx="10.5" cy="10.5" r="8.5" />
    <path d="m16.6 16.6 5.4 5.4" />
  </Svg>
);

export const HeartIcon = ({ active }: NavIconProps) => (
  <Svg filled={active}>
    <path d="M12 5.8c-1-1.8-2.8-3-5-3-3.1 0-5.5 2.6-5.5 6 0 3.3 2 5.4 5.2 8.1l4.2 3.7c.6.5 1.6.5 2.2 0l4.2-3.7c3.2-2.7 5.2-4.8 5.2-8.1 0-3.4-2.4-6-5.5-6-2.2 0-4 1.2-5 3z" />
  </Svg>
);

// Бандҳои «Сохтан».
export const PostIcon = () => (
  <Svg>
    <path d="M6.3 15.6A4.8 4.8 0 0 1 1.5 10.8V6.3a4.8 4.8 0 0 1 4.8-4.8h4.5a4.8 4.8 0 0 1 4.7 4M2.3 13l2.3-2.3a1.2 1.2 0 0 1 1.7 0" />
    <circle cx="5.3" cy="5.3" r="1.3" className="fill-ink" stroke="none" />
    <rect x="8.5" y="8.5" width="14" height="14" rx="4.8" />
    <path className="fill-ink" strokeWidth="1.4" d="M13.9 13.2v4.6l3.8-2.3z" />
  </Svg>
);

export const StoryIcon = () => (
  <Svg>
    <path d="M12 2a10 10 0 0 1 0 20M12 8v8M8 12h8" />
    <path strokeDasharray="2.6 3.7" d="M12 22a10 10 0 0 1 0-20" />
  </Svg>
);

export const LiveIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="1.8" className="fill-ink" stroke="none" />
    <path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8" />
  </Svg>
);

export const CreateIcon = () => (
  <Svg>
    <path d="M12 3v18M3 12h18" />
  </Svg>
);

// Ду кунҷ: кушодан дар саҳифаи пурра.
export const ExpandIcon = () => (
  <Svg>
    <path d="M14 4h6v6M10 20H4v-6" />
  </Svg>
);

export const MoreIcon = () => (
  <Svg>
    <path d="M3 4h18M3 12h18M3 20h18" />
  </Svg>
);
