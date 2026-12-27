"use client";

import { useMutation } from "@tanstack/react-query";
import { Archive, Bookmark, ShieldCheck } from "lucide-react";
import { useState } from "react";
import {
  MoreDialogs,
  MoreItems,
  type MoreDialog,
} from "@/features/settings/MoreItems";
import { useMe } from "@/features/auth/session";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { localeNames } from "@/shared/i18n/LanguageSelect";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { locales, type Locale } from "@/shared/i18n/locale";
import { buttonVariants } from "@/shared/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/shared/ui/menu";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import { MoreIcon } from "./NavIcons";
import { NavItemContent, navItemClass } from "./NavItem";

function MoreContent({ onOpen }: { onOpen: (dialog: MoreDialog) => void }) {
  const t = useT();
  const { id, role } = useMe();
  const { locale, setLocale } = useLocale();
  // Забон фавран иваз мешавад. Агар сабт нашавад, забони пештара бармегардад.
  const save = useMutation({
    mutationFn: (language: Locale) =>
      api(`/profiles/${id}`, { method: "PATCH", body: { language } }),
    onMutate(language) {
      setLocale(language);
      return locale;
    },
    onError(error, _language, previous) {
      if (previous) setLocale(previous);
      showToast(errorText(t, error), "error");
    },
  });
  return (
    <MenuContent side="top" align="start">
      <MenuLabel>{t.common.language}</MenuLabel>
      <MenuRadioGroup
        value={locale}
        onValueChange={(value) => save.mutate(value as Locale)}
      >
        {locales.map((value) => (
          <MenuRadioItem
            key={value}
            value={value}
            lang={value}
            onSelect={(event) => event.preventDefault()}
          >
            {localeNames[value]}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
      <MenuSeparator />
      <MenuItem asChild>
        <SafeLink href="/saved">
          <Bookmark className="size-5" aria-hidden="true" />
          {t.interactions.savedTitle}
        </SafeLink>
      </MenuItem>
      <MenuItem asChild>
        <SafeLink href="/archive">
          <Archive className="size-5" aria-hidden="true" />
          {t.interactions.archiveTitle}
        </SafeLink>
      </MenuItem>
      {role === "ADMIN" && (
        <MenuItem asChild>
          <SafeLink href="/admin">
            <ShieldCheck className="size-5" aria-hidden="true" />
            {t.admin.title}
          </SafeLink>
        </MenuItem>
      )}
      <MoreItems onOpen={onOpen} />
    </MenuContent>
  );
}

export function MoreMenu() {
  const t = useT();
  const [open, setOpen] = useState<MoreDialog>(null);
  return (
    <>
      <Menu modal={false}>
        <MenuTrigger className={navItemClass(false)}>
          <NavItemContent icon={MoreIcon} label={t.shell.more} />
        </MenuTrigger>
        <MoreContent onOpen={setOpen} />
      </Menu>
      <MoreDialogs open={open} onClose={() => setOpen(null)} />
    </>
  );
}

// Дар телефон менюи чап нест, пас More дар сари профили худ меистад (PhoneBar.tsx).
export function PhoneMore() {
  const t = useT();
  const [open, setOpen] = useState<MoreDialog>(null);
  return (
    <>
      <Menu modal={false}>
        <MenuTrigger
          aria-label={t.shell.more}
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <MoreIcon />
        </MenuTrigger>
        <MoreContent onOpen={setOpen} />
      </Menu>
      <MoreDialogs open={open} onClose={() => setOpen(null)} />
    </>
  );
}
