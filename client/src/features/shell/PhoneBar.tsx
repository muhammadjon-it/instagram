"use client";

import { ChevronDown, ChevronLeft } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useMe, useUnread } from "@/features/auth/session";
import { QueryLink } from "@/features/explore/QueryLink";
import { onHomeClick } from "@/features/posts/feedStore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Logo } from "@/shared/ui/Logo";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { SafeLink } from "@/shared/ui/SafeLink";
import { CreateMenu } from "./CreateMenu";
import { PhoneMore } from "./MoreMenu";
import { HeartIcon } from "./NavIcons";
import { NavLink } from "./NavLink";
import { Wordmark } from "./Wordmark";

const BAR =
  "fixed inset-x-0 top-0 z-30 flex h-13 items-center justify-between bg-bg px-2 md:hidden";
const FEEDS = ["following", "favorites"] as const;

// Сари саҳифа дар телефон: Home, профили худ ва саҳифаҳои дигар ҳар кадом сари худро доранд.
export function PhoneBar() {
  const pathname = usePathname();
  const { username } = useMe();
  if (pathname === "/")
    return (
      <Suspense fallback={<div className={BAR} />}>
        <HomeBar />
      </Suspense>
    );
  if (pathname === `/${username}`)
    return (
      <header className={BAR}>
        <Create />
        <PhoneMore />
      </header>
    );
  return (
    <header className={`${BAR} border-b border-line`}>
      <SafeLink
        href="/"
        aria-label="Instagram"
        onClick={onHomeClick}
        className="flex size-11 items-center justify-center"
      >
        <Logo className="size-7" />
      </SafeLink>
      <Heart />
    </header>
  );
}

// «+», «Instagram ⌄» бо ду лентаи дигар, дил. Дар лентаи дигар ба ҷойи онҳо бозгашт ва номи лента.
function HomeBar() {
  const t = useT();
  const param = useSearchParams().get("variant");
  const variant = FEEDS.find((name) => name === param);
  return (
    <header className={BAR}>
      {variant ? (
        <QueryLink
          href="/"
          active={false}
          aria-label={t.common.back}
          className="flex size-11 items-center justify-center"
        >
          <ChevronLeft className="size-7" aria-hidden="true" />
        </QueryLink>
      ) : (
        <Create />
      )}
      {variant ? (
        <p className="font-bold">{t.explore.variants[variant]}</p>
      ) : (
        <Menu modal={false}>
          <MenuTrigger
            aria-label="Instagram"
            className="flex h-11 items-center gap-1.5 px-2"
          >
            <Wordmark className="mt-1.5 h-7.5" />
            <ChevronDown className="mt-1 size-4" aria-hidden="true" />
          </MenuTrigger>
          <MenuContent align="center" className="w-50">
            {FEEDS.map((name) => (
              <MenuItem
                key={name}
                onSelect={() =>
                  window.history.pushState(null, "", `/?variant=${name}`)
                }
              >
                {t.explore.variants[name]}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
      )}
      <Heart />
    </header>
  );
}

const Create = () => (
  <div className="flex w-11">
    <CreateMenu compact />
  </div>
);

function Heart() {
  const t = useT();
  const unread = useUnread();
  return (
    <div className="flex w-11">
      <NavLink
        href="/notifications"
        icon={HeartIcon}
        label={t.shell.notifications}
        unread={unread?.notifications}
        compact
      />
    </div>
  );
}
