"use client";

import { cn } from "cn";
import { useT } from "@/shared/i18n/LocaleProvider";
import { useQuickFollow } from "./useSuggestions";

// Тугмаи матнии «Подписаться» дар сари пост ва панели рост.
export function FollowText({
  account,
  className,
}: {
  account: Parameters<ReturnType<typeof useQuickFollow>>[0];
  className?: string;
}) {
  const t = useT();
  const toggle = useQuickFollow();
  const { followStatus: status } = account;
  return (
    <button
      type="button"
      className={cn(
        "shrink-0 font-semibold hover:opacity-60",
        status ? "text-muted" : "text-link",
        className,
      )}
      onClick={() => toggle(account)}
    >
      {status === "ACCEPTED"
        ? t.profile.followed
        : status === "PENDING"
          ? t.profile.requested
          : t.profile.follow}
    </button>
  );
}
