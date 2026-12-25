import { useId } from "react";

export function Logo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#FCAF45" />
          <stop offset="0.35" stopColor="#FD1D1D" />
          <stop offset="0.65" stopColor="#E1306C" />
          <stop offset="1" stopColor="#833AB4" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${id})`} strokeWidth="4.5">
        <rect x="5" y="5" width="38" height="38" rx="12" />
        <circle cx="24" cy="24" r="8.5" />
      </g>
      <circle cx="34.5" cy="13.5" r="2.6" fill="#C13584" />
    </svg>
  );
}
