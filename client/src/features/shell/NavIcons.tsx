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
// Хати дохили шакли пур ранги заминаро мегирад, вагарна дида намешавад.
const detail = (active?: boolean) => (active ? "stroke-bg" : undefined);

export const GlyphIcon = () => (
  <Svg>
    <rect x="2" y="2" width="20" height="20" rx="5.5" />
    <circle cx="12" cy="12" r="4.6" />
    <circle cx="17.4" cy="6.6" r="1.3" className="fill-ink" stroke="none" />
  </Svg>
);

export const HomeIcon = ({ active }: NavIconProps) => (
  <Svg filled={active}>
    <path d="M2.5 11.2c0-.9.4-1.7 1-2.3l6.6-6.1a2.8 2.8 0 0 1 3.8 0l6.6 6.1c.6.6 1 1.4 1 2.3v9.3c0 .8-.7 1.5-1.5 1.5h-4.2v-6a3.8 3.8 0 0 0-7.6 0v6H4c-.8 0-1.5-.7-1.5-1.5z" />
  </Svg>
);

export const ReelsIcon = ({ active }: NavIconProps) => (
  <Svg filled={active}>
    <rect x="3" y="2" width="18" height="20" rx="5.5" />
    <path className={detail(active)} d="M9.7 8.6v6.8l5.8-3.4z" />
  </Svg>
);

export const MessagesIcon = ({ active }: NavIconProps) => (
  <Svg filled={active}>
    <path d="M4 3.2h16a1.8 1.8 0 0 1 1.5 2.7l-8 13.8a1.8 1.8 0 0 1-3.3-.5l-1.9-7.3-5.6-5.6A1.8 1.8 0 0 1 4 3.2z" />
    <path className={detail(active)} d="m8.3 11.9 6.7-3.9" />
  </Svg>
);

// Ҷустуҷӯ шакли пур надорад: фаъолаш ғафстар аст.
export const SearchIcon = ({ active }: NavIconProps) => (
  <Svg width={active ? 3 : 2}>
    <circle cx="10.8" cy="10.8" r="8.6" />
    <path d="m17 17 5 5" />
  </Svg>
);

export const HeartIcon = ({ active }: NavIconProps) => (
  <Svg filled={active}>
    <path d="M16.6 3.4c-1.9 0-3.6 1-4.6 2.7-1-1.7-2.7-2.7-4.6-2.7-3.1 0-5.4 2.5-5.4 5.7 0 4.6 4.3 7.7 8.6 11.4.8.7 2 .7 2.8 0C17.7 16.8 22 13.7 22 9.1c0-3.2-2.3-5.7-5.4-5.7z" />
  </Svg>
);

export const CreateIcon = () => (
  <Svg>
    <path d="M12 3v18M3 12h18" />
  </Svg>
);

export const MoreIcon = () => (
  <Svg>
    <path d="M3 4h18M3 12h18M3 20h18" />
  </Svg>
);
