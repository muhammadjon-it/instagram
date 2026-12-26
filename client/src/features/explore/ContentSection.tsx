"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { postPath } from "@/features/posts/api";
import { Thumb } from "@/features/posts/Thumb";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import {
  useForget,
  useReset,
  useTasteList,
  type TasteItem,
  type TasteList,
} from "./api";
import { Favorites } from "./Favorites";
import { HiddenWords } from "./HiddenWords";

const LISTS: TasteList[] = [
  "interested",
  "not-interested",
  "hidden",
  "accounts",
];

// Settings → Танзими мундариҷа (R-127, R-074). Ҳар рӯйхат танҳо ҳангоми кушодан пурсида мешавад.
export function ContentSection() {
  const { lists } = useT().explore.content;
  return (
    <div className="divide-y divide-line border-y border-line">
      <Part title={lists.favorites}>
        <Favorites />
      </Part>
      {LISTS.map((list) => (
        <Part key={list} title={lists[list]}>
          <Taste list={list} />
        </Part>
      ))}
      <Part title={lists.words}>
        <HiddenWords />
      </Part>
      <Part title={lists.reset}>
        <Reset />
      </Part>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <section>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex min-h-14 w-full items-center justify-between gap-3 text-left font-semibold"
        >
          {title}
          <ChevronDown
            className={`size-5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
      </h3>
      <div id={id} hidden={!open} className="pb-5">
        {open && children}
      </div>
    </section>
  );
}

function Taste({ list }: { list: TasteList }) {
  const t = useT();
  const query = useTasteList(list);
  const forget = useForget(list);
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <RowsSkeleton />
    );
  const items = query.data.pages.flatMap((page) => page.items);
  if (!items.length && !query.hasNextPage)
    return <p className="text-sm text-muted">{t.explore.content.empty}</p>;
  return (
    <>
      <ul>
        {items.map((item) => (
          <li key={item.id} className="flex min-h-15 items-center gap-3 py-1.5">
            <Row item={item} />
            <Button
              variant="secondary"
              aria-label={
                item.account
                  ? t.explore.content.undoAccount(item.account.username)
                  : item.post
                    ? t.explore.content.undoPost(item.post.author.username)
                    : undefined
              }
              pending={forget.isPending && forget.variables === item.id}
              onClick={() => forget.mutate(item.id)}
            >
              {t.explore.content.undo}
            </Button>
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
    </>
  );
}

function Row({ item: { account, post } }: { item: TasteItem }) {
  const t = useT();
  const link = "flex min-w-0 flex-1 items-center gap-3 rounded-lg text-sm";
  if (account)
    return (
      <SafeLink href={`/${account.username}`} className={link}>
        <Avatar name={account.username} mediaId={account.avatarMediaId} />
        <span className="truncate font-semibold">{account.username}</span>
      </SafeLink>
    );
  if (!post)
    return (
      <p className="min-w-0 flex-1 text-sm text-muted">
        {t.explore.content.lost}
      </p>
    );
  const [cover] = post.media;
  return (
    <SafeLink href={postPath(post)} className={link}>
      {cover && <Thumb media={cover} className="size-11 shrink-0 rounded-md" />}
      <span className="min-w-0">
        <span className="block truncate font-semibold">
          {post.author.username}
        </span>
        <span className="block truncate text-muted">{post.caption}</span>
      </span>
    </SafeLink>
  );
}

function Reset() {
  const t = useT();
  const words = t.explore.content;
  const reset = useReset();
  const [asking, setAsking] = useState(false);
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-ink/75">{words.resetHint}</p>
      <Button variant="secondary" onClick={() => setAsking(true)}>
        {words.resetAction}
      </Button>
      {asking && (
        <ConfirmDialog
          title={words.resetTitle}
          text={words.resetHint}
          action={words.resetAction}
          danger
          pending={reset.isPending}
          onConfirm={() =>
            reset.mutate(undefined, {
              onSuccess: () => {
                setAsking(false);
                showToast(words.resetDone);
              },
            })
          }
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}
