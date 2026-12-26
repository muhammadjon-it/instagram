"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useMe } from "@/features/auth/session";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { api, type ApiError } from "@/shared/api/client";
import { formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import type { ElementInput, Story, StoryElement } from "./api";
import { openComposer } from "./composerStore";
import { StoryGridSkeleton } from "./StoryArchive";
import { StoryThumb } from "./StoryThumb";
import { openViewer } from "./viewerStore";

const card =
  "w-[72cqw] rounded-[4cqw] bg-white p-[4cqw] text-center text-[4.2cqw] text-[#0c1014] shadow-lg";
const title = "mb-[3cqw] font-bold break-words";
const button =
  "min-h-[11cqw] flex-1 rounded-[2.5cqw] bg-[#eef0f3] px-[2cqw] font-semibold hover:bg-[#dfe3e8] disabled:opacity-60";

type Common = {
  storyId: string;
  canAnswer: boolean;
  onAnswer: (element: StoryElement) => void;
  onError: (error: ApiError) => void;
  onTyping: (typing: boolean) => void;
  onLeave: () => void;
};
type View<K> = Common & { element: Extract<StoryElement, { kind: K }> };

// Викторина: ҷавоби дуруст танҳо баъди интихоб меояд (020-AC1, 020-AC2).
export function Quiz({
  element,
  canAnswer,
  onError,
  send,
}: View<"QUIZ"> & {
  send: (body: object, key: string) => Promise<unknown>;
}) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const { options, answer, correct, results, question } = element;
  const choose = async (choice: number) => {
    setPending(true);
    await send({ choice }, crypto.randomUUID()).catch(onError);
    setPending(false);
  };
  return (
    <div className={card}>
      <p className={title}>{question}</p>
      <div className="flex flex-col gap-[2cqw]">
        {options.map((option, index) =>
          canAnswer && answer === null ? (
            <button
              key={index}
              type="button"
              disabled={pending}
              aria-label={t.stories.element.vote(option)}
              onClick={() => choose(index)}
              className={cn(button, "min-h-[12cqw] flex-none break-words")}
            >
              {option}
            </button>
          ) : (
            <p
              key={index}
              data-option
              className={cn(
                "flex min-h-[12cqw] items-center gap-[2cqw] rounded-[2.5cqw] bg-[#eef0f3] px-[3cqw] py-[2.5cqw] text-left font-semibold",
                correct === index && "bg-[#c9f2d1]",
                correct !== null &&
                  answer === index &&
                  correct !== index &&
                  "bg-[#ffd5d8]",
              )}
            >
              <span className="min-w-0 flex-1 break-words">{option}</span>
              {correct === index && (
                <Check
                  className="size-[5cqw]"
                  role="img"
                  aria-label={t.storyExtras.right}
                />
              )}
              {correct !== null && answer === index && correct !== index && (
                <X
                  className="size-[5cqw]"
                  role="img"
                  aria-label={t.storyExtras.wrong}
                />
              )}
              {results && <span>{results[index]}%</span>}
            </p>
          ),
        )}
      </div>
    </div>
  );
}

const two = (value: number) => String(value).padStart(2, "0");
// Вақти боқимонда; санаи анҷом бо минтақаи ҳар бинанда (020-AC4).
function Clock({ endsAt }: { endsAt: string }) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const end = new Date(endsAt);
  const left = Math.max(0, Math.ceil((end.getTime() - now) / 1000));
  return (
    <>
      <p className="text-[6cqw] font-bold tabular-nums" role="timer">
        {left
          ? `${Math.floor(left / 86_400)} : ${two(Math.floor(left / 3600) % 24)} : ${two(Math.floor(left / 60) % 60)} : ${two(left % 60)}`
          : t.storyExtras.ended}
      </p>
      <p className="text-[3.4cqw] text-[#565d66]">
        <time dateTime={endsAt}>{formatDateTime(end, locale, timeZone)}</time>
      </p>
    </>
  );
}

export const CountdownCard = ({
  name,
  endsAt,
  children,
}: {
  name: string;
  endsAt: string;
  children?: React.ReactNode;
}) => (
  <div className={card}>
    <p className={title}>{name}</p>
    <Clock endsAt={endsAt} />
    {children}
  </div>
);

export function Countdown({
  element,
  storyId,
  canAnswer,
  onAnswer,
  onError,
}: View<"COUNTDOWN">) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const { reminded } = element;
  const toggle = async () => {
    setPending(true);
    try {
      await api(`/stories/${storyId}/elements/${element.id}/reminder`, {
        method: reminded ? "DELETE" : "PUT",
      });
      onAnswer({ ...element, reminded: !reminded });
    } catch (error) {
      onError(error as ApiError);
    }
    setPending(false);
  };
  return (
    <CountdownCard name={element.name} endsAt={element.endsAt}>
      {canAnswer && (
        <button
          type="button"
          disabled={pending}
          aria-pressed={reminded}
          onClick={toggle}
          className={cn(button, "mt-[3cqw] w-full")}
        >
          {reminded ? t.storyExtras.reminded : t.storyExtras.remind}
        </button>
      )}
    </CountdownCard>
  );
}

export const PromptCard = ({
  prompt,
  children,
}: {
  prompt: string;
  children?: React.ReactNode;
}) => {
  const t = useT();
  return (
    <div className={card}>
      <p className="mb-[1cqw] text-[3.4cqw] text-[#565d66]">
        {t.storyExtras.kinds.ADD_YOURS}
      </p>
      <p className={title}>{prompt}</p>
      {children}
    </div>
  );
};

export function AddYours({ element, onTyping, onLeave }: View<"ADD_YOURS">) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { prompt, chainId } = element;
  const show = (value: boolean) => {
    setOpen(value);
    onTyping(value);
  };
  const join = () => {
    onLeave();
    const input: ElementInput = {
      kind: "ADD_YOURS",
      prompt,
      chainId: chainId!,
      x: 0.5,
      y: 0.5,
    };
    openComposer(null, input);
  };
  return (
    <PromptCard prompt={prompt}>
      {chainId && (
        <div className="flex gap-[2cqw]">
          <button type="button" className={button} onClick={join}>
            {t.storyExtras.join}
          </button>
          <button type="button" className={button} onClick={() => show(true)}>
            {t.storyExtras.seeAll}
          </button>
        </div>
      )}
      {open && chainId && (
        <Chain
          id={chainId}
          prompt={prompt}
          onClose={() => show(false)}
          onOpen={(id) => {
            onLeave();
            openViewer({ kind: "story", id });
          }}
        />
      )}
    </PromptCard>
  );
}

// Танҳо Stories-и фаъоли барои бинанда дастрас (020-AC6).
function Chain({
  id,
  prompt,
  onClose,
  onOpen,
}: {
  id: string;
  prompt: string;
  onClose: () => void;
  onOpen: (storyId: string) => void;
}) {
  const t = useT();
  const query = useInfiniteQuery({
    queryKey: ["story-chain", id],
    queryFn: ({ pageParam }) =>
      api<{ stories: Story[]; nextCursor: string | null }>(
        `/stories/chains/${id}${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 0,
  });
  const error = query.error as ApiError | null;
  const gone = error?.status === 403;
  const stories = query.data?.pages.flatMap((page) => page.stories);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={prompt} className="md:w-[560px]">
        <div className="min-h-64 p-3">
          {stories ? (
            <>
              <ul className="grid grid-cols-3 gap-2">
                {stories.map((story) => (
                  <li key={story.id}>
                    <button
                      type="button"
                      className="block w-full overflow-hidden rounded-lg text-left"
                      aria-label={t.stories.open(story.author.username)}
                      onClick={() => onOpen(story.id)}
                    >
                      <StoryThumb story={story} />
                      <span className="block truncate py-1 text-xs font-semibold">
                        {story.author.username}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <LoadMore query={query} />
            </>
          ) : gone ? (
            <p role="status" className="py-16 text-center text-muted">
              {t.storyExtras.chainEmpty}
            </p>
          ) : error ? (
            <LoadError
              error={error}
              pending={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : (
            <StoryGridSkeleton />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
