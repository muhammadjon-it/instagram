"use client";

import { cn } from "cn";
import { Archive, ArrowLeft, Check, Plus } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { useFail } from "@/features/interactions/api";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { countCharacters } from "@/features/posts/captionText";
import { ConfirmDialog, SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty } from "@/features/profile/ProfileTabs";
import { api, type ApiError } from "@/shared/api/client";
import { formatDate, formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Field, FieldError } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { showToast } from "@/shared/ui/toast";
import {
  useHighlight,
  useHighlights,
  useSaveHighlight,
  useStoryArchive,
  type HighlightStories,
  type Story,
} from "./api";
import { Cover, StoryThumb } from "./StoryThumb";

const MAX_NAME = 15;
type FormProps = {
  highlight?: HighlightStories;
  first?: Story;
  onClose: () => void;
  onSaved?: () => void;
};

// Сохтан дар ду қадам: ном, баъд Stories аз Archive ва Cover. Таҳрир ҳама дар як ҷо (008-AC41, 008-AC44).
export function HighlightForm(props: FormProps) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent
        title={
          props.highlight ? t.stories.highlight.edit : t.stories.highlight.new
        }
        className="md:w-[560px]"
      >
        <Form {...props} />
      </DialogContent>
    </Dialog>
  );
}

export function EditHighlight({
  id,
  onClose,
  onSaved,
}: {
  id: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const { data, error, isFetching, refetch } = useHighlight(id);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.stories.highlight.edit} className="md:w-[560px]">
        {data ? (
          <Form highlight={data} onClose={onClose} onSaved={onSaved} />
        ) : error ? (
          <LoadError
            error={error as ApiError}
            pending={isFetching}
            onRetry={() => refetch()}
          />
        ) : (
          <ThumbSkeleton />
        )}
      </DialogContent>
    </Dialog>
  );
}

const GRID = "grid grid-cols-3 gap-1 sm:grid-cols-4";
const ThumbSkeleton = () => (
  <div data-skeleton className={`${GRID} p-4`}>
    {[1, 2, 3, 4].map((key) => (
      <Skeleton key={key} className="aspect-9/16" />
    ))}
  </div>
);

function Form({ highlight, first, onClose, onSaved }: FormProps) {
  const t = useT();
  const words = t.stories.highlight;
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const fail = useFail();
  const archive = useStoryArchive();
  const save = useSaveHighlight(highlight?.id);
  const own = highlight?.stories ?? (first ? [first] : []);
  const [name, setName] = useState(highlight?.name ?? "");
  const [chosen, setChosen] = useState(() => own.map(({ id }) => id));
  const [cover, setCover] = useState(highlight?.coverStoryId ?? null);
  const [checked, setChecked] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [named, setNamed] = useState(Boolean(highlight));

  const all = [
    ...new Map(
      [
        ...own,
        ...(archive.data?.pages.flatMap((page) => page.stories) ?? []),
      ].map((story) => [story.id, story]),
    ).values(),
  ];
  // Cover-и пешфарз кӯҳнатарин Story аст, мисли сервер.
  const picked = all
    .filter(({ id }) => chosen.includes(id))
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
  const current = chosen.includes(cover ?? "")
    ? cover
    : (picked[0]?.id ?? null);
  const length = countCharacters(name.trim());
  const badName = length < 1 || length > MAX_NAME;

  const send = () =>
    save.mutate(
      { name, storyIds: chosen, coverStoryId: chosen.length ? current : null },
      {
        onSuccess: () => {
          showToast(chosen.length ? words.saved : words.removed);
          onClose();
          onSaved?.();
        },
        onError: fail,
      },
    );
  const nameError = badName ? words.nameError : undefined;
  const submit = () => {
    if (!named) {
      if (!badName) setNamed(true);
      return;
    }
    setChecked(true);
    if (badName) return;
    if (chosen.length) send();
    else if (highlight) setConfirm(true);
  };
  if (!named)
    return (
      <form
        className="flex flex-col gap-4 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field
          label={words.name}
          value={name}
          autoComplete="off"
          autoFocus
          // Холӣ: танҳо тугма ғайрифаъол аст. Дароз: сабаб дар назди майдон.
          error={length > 0 ? nameError : undefined}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" size="profile" disabled={badName}>
          {words.next}
        </Button>
      </form>
    );
  return (
    <form
      className="flex flex-col gap-4 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {highlight ? (
        <Field
          label={words.name}
          value={name}
          autoComplete="off"
          error={checked ? nameError : undefined}
          onChange={(event) => setName(event.target.value)}
        />
      ) : (
        <div className="flex min-h-11 items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="-ml-2"
            aria-label={t.common.back}
            onClick={() => setNamed(false)}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <p className="min-w-0 truncate font-semibold">{name.trim()}</p>
        </div>
      )}
      {picked.length > 0 && (
        <fieldset className="min-w-0">
          <legend className="pb-2 text-sm font-semibold">{words.cover}</legend>
          <div className="flex gap-3 overflow-x-auto p-1">
            {picked.map((story, index) => (
              <label key={story.id} className="relative shrink-0">
                <input
                  type="radio"
                  name="cover"
                  className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                  aria-label={words.coverOf(index + 1)}
                  checked={current === story.id}
                  onChange={() => setCover(story.id)}
                />
                <span className="block size-16 overflow-hidden rounded-full border-2 border-bg outline-2 outline-line peer-checked:outline-primary peer-focus-visible:outline-4">
                  <Cover media={story.media ?? story.post?.media ?? null} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="min-w-0">
        <legend className="pb-2 text-sm font-semibold">{words.stories}</legend>
        {all.length > 0 && (
          <ul className={GRID}>
            {all.map((story) => {
              const on = chosen.includes(story.id);
              const date = new Date(story.createdAt);
              return (
                <li key={story.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={words.select(
                      formatDateTime(date, locale, timeZone),
                    )}
                    className="relative block w-full overflow-hidden rounded-lg"
                    onClick={() =>
                      setChosen(
                        on
                          ? chosen.filter((id) => id !== story.id)
                          : [...chosen, story.id],
                      )
                    }
                  >
                    <StoryThumb story={story} />
                    <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 py-0.5 text-[11px] text-white">
                      {formatDate(date, locale, timeZone)}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full border-2 border-white text-white shadow",
                        on ? "bg-primary" : "bg-black/30",
                      )}
                    >
                      {on && <Check className="size-4" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {archive.data ? (
          <>
            {!all.length && (
              <Empty icon={Archive} title={t.stories.archive.empty}>
                {t.stories.archive.emptyHint}
              </Empty>
            )}
            <LoadMore query={archive} />
          </>
        ) : archive.error ? (
          <LoadError
            error={archive.error}
            pending={archive.isFetching}
            onRetry={() => archive.refetch()}
          />
        ) : (
          <ThumbSkeleton />
        )}
        <FieldError id="highlight-stories">
          {checked && !chosen.length && !highlight
            ? words.chooseOne
            : undefined}
        </FieldError>
      </fieldset>
      <div className="sticky bottom-0 -mx-4 -mb-4 bg-popover p-4">
        <Button
          type="submit"
          size="profile"
          className="w-full"
          pending={save.isPending}
        >
          {words.save}
        </Button>
      </div>
      {confirm && (
        <ConfirmDialog
          title={words.removeTitle}
          text={words.emptyHint}
          action={words.remove}
          danger
          pending={save.isPending}
          onClose={() => setConfirm(false)}
          onConfirm={send}
        />
      )}
    </form>
  );
}

// Аз тамошогар: ба Highlight-и мавҷуда ё нав (008-AC40).
export function AddToHighlight({
  story,
  onClose,
}: {
  story: Story;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.stories.highlight;
  const me = useMe();
  const fail = useFail();
  const query = useHighlights(me.id);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const { refetch } = query;
  const add = async (id: string) => {
    setBusy(id);
    try {
      const { stories } = await api<HighlightStories>(`/highlights/${id}`);
      const storyIds = [
        ...new Set([...stories.map((one) => one.id), story.id]),
      ];
      await api(`/highlights/${id}`, { method: "PATCH", body: { storyIds } });
      refetch();
      showToast(words.added);
      onClose();
    } catch (error) {
      setBusy(null);
      fail(error as ApiError);
    }
  };
  if (creating) return <HighlightForm first={story} onClose={onClose} />;
  const row =
    "flex min-h-15 w-full items-center gap-3 px-4 py-2 text-left font-semibold hover:bg-surface disabled:opacity-50";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.add} className={SMALL_DIALOG}>
        <div className="py-2">
          <button
            type="button"
            className={row}
            onClick={() => setCreating(true)}
          >
            <span className="flex size-11 items-center justify-center rounded-full border border-line">
              <Plus className="size-5" aria-hidden="true" />
            </span>
            {words.new}
          </button>
          {query.data ? (
            query.data.highlights.map(({ id, name, cover }) => (
              <button
                key={id}
                type="button"
                className={row}
                disabled={busy !== null}
                onClick={() => add(id)}
              >
                <span className="size-11 overflow-hidden rounded-full">
                  <Cover media={cover} />
                </span>
                <span className="min-w-0 truncate">{name}</span>
              </button>
            ))
          ) : query.error ? (
            <LoadError
              error={query.error as ApiError}
              pending={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : (
            <RowsSkeleton />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
