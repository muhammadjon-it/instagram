import { Heart } from "lucide-react";

// Тасвири худамон: се акси кӯҳҳо. Тасвирҳои Instagram нусха намешаванд.
function Scene({
  sky,
  sun,
  far,
  near,
  water,
  className,
}: {
  sky: string;
  sun: string;
  far: string;
  near: string;
  water: string;
  className: string;
}) {
  return (
    <svg
      viewBox="0 0 240 320"
      className={`absolute w-60 rounded-3xl border-4 border-bg shadow-xl ${className}`}
    >
      <rect width="240" height="320" fill={sky} />
      <circle cx="168" cy="92" r="26" fill={sun} />
      <path d="M0 210 48 140l26 30 44-72 40 58 28-34 54 80v110H0Z" fill={far} />
      <path d="m118 98 17 25-12-4-9 9-10-7Z" fill="#fff" opacity=".85" />
      <path d="M0 238 60 186l46 40 52-54 82 68v80H0Z" fill={near} />
      <path d="M0 262q60-14 120 0t120 0v58H0Z" fill={water} />
      <path
        d="M36 286h60M128 298h72M70 308h40"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity=".35"
      />
    </svg>
  );
}

export function LoginArt() {
  return (
    <div aria-hidden="true" className="relative h-100 w-130">
      <Scene
        className="top-10 left-2 -rotate-12"
        sky="#F7C9A9"
        sun="#FFF1D6"
        far="#C77F7A"
        near="#7A4B63"
        water="#A8657A"
      />
      <Scene
        className="top-10 right-2 rotate-12"
        sky="#1F2A5C"
        sun="#F2EFD9"
        far="#3A4A8C"
        near="#141B3F"
        water="#26356F"
      />
      <Scene
        className="top-2 left-35"
        sky="#BFE3F5"
        sun="#FFD766"
        far="#6E9BB8"
        near="#2F6B5B"
        water="#3FA7B8"
      />
      <span className="absolute right-22 bottom-4 flex h-14 items-center gap-2 rounded-full bg-bg px-5 text-lg font-semibold shadow-xl">
        <Heart className="size-6 fill-badge text-badge" />
        128
      </span>
    </div>
  );
}
