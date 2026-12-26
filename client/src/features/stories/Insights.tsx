"use client";

import type { UseInfiniteQueryResult } from "@tanstack/react-query";
import { cn } from "cn";
import { Eye, Heart, MessageCircle } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Account } from "@/features/interactions/api";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty } from "@/features/profile/ProfileTabs";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { SafeLink } from "@/shared/ui/SafeLink";
import {
  useAnswers,
  useViewers,
  type Answer,
  type Story,
  type StoryElement,
} from "./api";
import { closeViewer } from "./viewerStore";

type Asked = Extract<
  StoryElement,
  { kind: "POLL" | "QUESTION" | "SLIDER" | "QUIZ" }
>;
const isAsked = (element: StoryElement): element is Asked =>
  ["POLL", "QUESTION", "SLIDER", "QUIZ"].includes(element.kind);

// Танҳо барои муаллиф: тамошобинон ва ҷавобҳо (008-AC17, 008-AC30).
export function Insights({
  story,
  onClose,
}: {
  story: Story;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.stories.insights;
  const asked = story.elements.filter(isAsked);
  const nameOf = (kind: Asked["kind"] | "viewers") =>
    kind === "QUIZ" ? t.storyExtras.kinds.QUIZ : words[kind];
  const [tab, setTab] = useState("viewers");
  const element = asked.find(({ id }) => id === tab);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={nameOf(element?.kind ?? "viewers")}
        className="md:w-[440px]"
      >
        {asked.length > 0 && (
          <div
            role="group"
            aria-label={words.viewers}
            className="flex flex-wrap gap-2 px-4 pt-4"
          >
            {[{ id: "viewers", kind: "viewers" as const }, ...asked].map(
              ({ id, kind }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={tab === id}
                  onClick={() => setTab(id)}
                  className={cn(
                    "h-8 rounded-full px-4 text-sm font-semibold",
                    tab === id
                      ? "bg-ink text-bg"
                      : "bg-secondary hover:bg-line",
                  )}
                >
                  {nameOf(kind)}
                </button>
              ),
            )}
          </div>
        )}
        <div className="min-h-64 py-3">
          {element ? (
            <Answers key={element.id} story={story} element={element} />
          ) : (
            <Viewers id={story.id} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Viewers({ id }: { id: string }) {
  const t = useT();
  const query = useViewers(id);
  const viewers = query.data?.pages.flatMap((page) => page.viewers);
  return (
    <Rows
      query={query}
      rows={viewers?.map((viewer) => (
        <Row key={viewer.id} account={viewer}>
          <span className="shrink-0 text-xs text-muted">
            {t.storyExtras.watched(viewer.watched)}
          </span>
          {viewer.liked && (
            <Heart
              role="img"
              aria-label={t.stories.insights.liked}
              className="size-5 shrink-0 fill-[#ff3040] text-[#ff3040]"
            />
          )}
        </Row>
      ))}
      empty={<Empty icon={Eye} title={t.stories.insights.noViewers} />}
    />
  );
}

function Answers({ story, element }: { story: Story; element: Asked }) {
  const t = useT();
  const query = useAnswers(story.id, element.id);
  const answers = query.data?.pages.flatMap((page) => page.answers);
  const show = ({ choice, value, text }: Answer) =>
    element.kind === "QUIZ"
      ? `${choice === element.correct ? "✓" : "✗"} ${element.options[choice!]}`
      : element.kind === "POLL"
        ? element.options[choice!]
        : element.kind === "SLIDER"
          ? `${element.emoji} ${value}%`
          : text;
  return (
    <>
      {element.question && (
        <p className="px-4 pb-2 font-semibold break-words">
          {element.question}
        </p>
      )}
      {(element.kind === "POLL" || element.kind === "QUIZ") && (
        <ul className="px-4 pb-2 text-sm">
          {element.options.map((option, index) => (
            <li key={index} className="flex justify-between gap-3">
              <span className="min-w-0 break-words">{option}</span>
              <span className="font-semibold">{element.results?.[index]}%</span>
            </li>
          ))}
        </ul>
      )}
      {element.kind === "SLIDER" && element.average !== null && (
        <p className="px-4 pb-2 text-sm">
          {t.stories.element.average(element.average)}
        </p>
      )}
      <Rows
        query={query}
        rows={answers?.map((answer) => (
          <Row key={answer.id} account={answer.account} text={show(answer)} />
        ))}
        empty={
          <Empty icon={MessageCircle} title={t.stories.insights.noAnswers} />
        }
      />
    </>
  );
}

function Rows({
  query,
  rows,
  empty,
}: {
  query: UseInfiniteQueryResult<unknown, Error>;
  rows?: ReactNode[];
  empty: ReactNode;
}) {
  if (!rows)
    return query.error ? (
      <LoadError
        error={query.error as ApiError}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <RowsSkeleton />
    );
  if (!rows.length) return empty;
  return (
    <>
      <ul>{rows}</ul>
      <LoadMore query={query} />
    </>
  );
}

const Row = ({
  account,
  text,
  children,
}: {
  account: Account;
  text?: string | null;
  children?: ReactNode;
}) => (
  <li className="flex min-h-15 items-center gap-3 px-4 py-2">
    <SafeLink
      href={`/${account.username}`}
      onNavigate={closeViewer}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-lg"
    >
      <Avatar name={account.username} mediaId={account.avatarMediaId} />
      <span className="min-w-0 text-sm">
        <span className="block truncate font-semibold">{account.username}</span>
        <span
          className={text ? "block break-words" : "block truncate text-muted"}
        >
          {text ?? account.displayName}
        </span>
      </span>
    </SafeLink>
    {children}
  </li>
);
