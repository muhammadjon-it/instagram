import { cn } from "cn";
import { useT } from "@/shared/i18n/LocaleProvider";

export function LiveBadge({ className }: { className?: string }) {
  const t = useT();
  return (
    <span
      className={cn(
        "rounded-md bg-[#d6001c] px-1.5 py-0.5 text-[11px] leading-4 font-bold text-white",
        className,
      )}
    >
      {t.live.badge}
    </span>
  );
}
