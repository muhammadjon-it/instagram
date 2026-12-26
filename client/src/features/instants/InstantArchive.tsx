"use client";

import { cn } from "cn";
import { Camera, Check, CirclePlus } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { Thumb } from "@/features/posts/Thumb";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { formatDateTime, months } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { useInstantArchive, useSaveCollage, type OwnInstant } from "./api";
import { OwnInstantScreen } from "./OwnInstantScreen";
import { makeCollage } from "./photo";
import { SQUIRCLE } from "./Screen";

const MAX_COLLAGE = 6;
const WEEK_MS = 7 * 24 * 60 * 60_000;

// Instant-ҳои худам, 1 сол, танҳо барои ман (013-AC21): ин ҳафта, ин моҳ, баъд аз рӯйи моҳ.
export function InstantArchive() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const query = useInstantArchive();
  const [openId, setOpenId] = useState<string | null>(null);
  // null: режими муқаррарӣ. Рӯйхат: интихоб барои дайҷест, бо тартиби пахш.
  const [picked, setPicked] = useState<OwnInstant[] | null>(null);
  const [today] = useState(() => new Date());
  const rows = query.data?.pages.flatMap((page) => page.instants);
  const groupOf = (date: Date) => {
    if (today.getTime() - date.getTime() < WEEK_MS)
      return t.notifications.groups.week;
    const [month, year] = [date.getMonth(), date.getFullYear()];
    return month === today.getMonth() && year === today.getFullYear()
      ? t.notifications.groups.month
      : t.instants.monthOf(months[locale][month], year);
  };
  const groups = new Map<string, OwnInstant[]>();
  for (const item of rows ?? []) {
    const name = groupOf(new Date(item.createdAt));
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  const press = (item: OwnInstant) => {
    if (!picked) setOpenId(item.id);
    else if (picked.some(({ id }) => id === item.id))
      setPicked(picked.filter(({ id }) => id !== item.id));
    else if (picked.length < MAX_COLLAGE) setPicked([...picked, item]);
  };
  return (
    <>
      <p className="px-4 pt-4 text-center text-xs text-muted">
        {picked ? t.instants.collagePick : t.instants.archiveHint}
      </p>
      {!rows ? (
        query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <div className="pt-4">
            <GridSkeleton />
          </div>
        )
      ) : rows.length ? (
        [...groups].map(([name, items]) => (
          <section key={name} aria-label={name} className="px-2 pt-6">
            <h2 className="px-2 pb-3 text-base font-bold">{name}</h2>
            <ul className="grid grid-cols-3 gap-2 md:gap-4">
              {items.map((item) => {
                const chosen = picked?.some(({ id }) => id === item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-label={`Instant, ${formatDateTime(new Date(item.createdAt), locale, timeZone)}`}
                      aria-pressed={picked ? chosen : undefined}
                      onClick={() => press(item)}
                      className={cn(
                        "relative block aspect-square w-full bg-secondary",
                        SQUIRCLE,
                      )}
                    >
                      <Thumb
                        media={item.media}
                        className={cn("size-full", chosen && "opacity-50")}
                      />
                      {item.reactions && (
                        <span className="absolute top-[12%] right-[16%] flex items-center gap-1 text-sm font-bold text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">
                          {item.reactions.emoji} {item.reactions.count}
                        </span>
                      )}
                      {item.collage && (
                        <span className="absolute inset-x-0 bottom-[10%] mx-auto w-fit rounded-full bg-black/60 px-2 text-[11px] leading-5 text-white">
                          {t.instants.collage}
                        </span>
                      )}
                      {chosen && (
                        <span className="absolute inset-0 m-auto flex size-8 items-center justify-center rounded-full bg-primary text-white">
                          <Check className="size-5" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ) : (
        <Empty icon={Camera} title={t.instants.archiveEmpty} />
      )}
      <LoadMore query={query} />
      {rows && rows.length > 1 && (
        <div className="pointer-events-none sticky bottom-6 z-10 flex justify-center gap-2 pt-8 *:pointer-events-auto">
          {picked ? (
            <PickBar picked={picked} onClose={() => setPicked(null)} />
          ) : (
            <button
              type="button"
              onClick={() => setPicked([])}
              className="flex h-13 items-center gap-2.5 rounded-full bg-ink px-6 text-base font-bold text-bg shadow-xl"
            >
              <CirclePlus className="size-6" aria-hidden="true" />
              {t.instants.digest}
            </button>
          )}
        </div>
      )}
      {openId && rows && (
        <OwnInstantScreen
          rows={rows}
          id={openId}
          onChange={setOpenId}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

function PickBar({
  picked,
  onClose,
}: {
  picked: OwnInstant[];
  onClose: () => void;
}) {
  const t = useT();
  const save = useSaveCollage();
  const [drawing, setDrawing] = useState(false);
  async function make() {
    setDrawing(true);
    const photo = await makeCollage(picked.map((item) => item.media.url)).catch(
      () => null,
    );
    setDrawing(false);
    if (!photo) return showToast(t.instants.collageFailed, "error");
    URL.revokeObjectURL(photo.url);
    save.mutate(
      { photo: photo.file, ids: picked.map((item) => item.id) },
      {
        onSuccess() {
          showToast(t.instants.collageSaved);
          onClose();
        },
      },
    );
  }
  return (
    <>
      <Button
        size="profile"
        variant="secondary"
        className="shadow-xl"
        onClick={onClose}
      >
        {t.instants.cancel}
      </Button>
      <Button
        size="profile"
        className="shadow-xl"
        disabled={picked.length < 2}
        pending={drawing || save.isPending}
        onClick={make}
      >
        {t.instants.collageMake(picked.length)}
      </Button>
    </>
  );
}
