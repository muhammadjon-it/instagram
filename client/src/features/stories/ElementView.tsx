"use client";

import { cn } from "cn";
import { Check, Link2 } from "lucide-react";
import { useRef, useState } from "react";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import type { ElementInput, StoryElement } from "./api";
import {
  AddYours,
  Countdown,
  CountdownCard,
  PromptCard,
  Quiz,
} from "./ExtraViews";
import { StickerImage } from "./Stickers";
import { StoryText } from "./TextStyle";

export const siteOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
const card =
  "w-[72cqw] rounded-[4cqw] bg-white p-[4cqw] text-center text-[4.2cqw] text-[#0c1014] shadow-lg";
const pill =
  "flex max-w-[80cqw] items-center gap-[1.5cqw] rounded-[3cqw] bg-white px-[4cqw] py-[2.5cqw] text-[4.4cqw] font-semibold text-[#0c1014] shadow-lg";
const question = "mb-[3cqw] font-bold break-words";

// Намуди беҳаракат: ҳангоми сохтан ҳамон чизе, ки тамошобин мебинад.
export function ElementPreview({ element }: { element: ElementInput }) {
  const t = useT();
  switch (element.kind) {
    case "TEXT":
      return <StoryText element={element} />;
    case "COUNTDOWN":
      return <CountdownCard name={element.name} endsAt={element.endsAt} />;
    case "ADD_YOURS":
      return <PromptCard prompt={element.prompt} />;
    // Расм дар қабати худ аст (Drawing.tsx).
    case "DRAW":
      return null;
    case "QUIZ":
    case "POLL":
      return (
        <div className={card}>
          {element.question && <p className={question}>{element.question}</p>}
          <div className="flex flex-col gap-[2cqw]">
            {element.options.map((option, index) => (
              <span
                key={index}
                className="rounded-[2.5cqw] bg-[#eef0f3] px-[3cqw] py-[2.8cqw] font-semibold break-words"
              >
                {option}
              </span>
            ))}
          </div>
        </div>
      );
    case "QUESTION":
      return (
        <div className={card}>
          <p className={question}>{element.question}</p>
          <span className="block rounded-[2.5cqw] bg-[#eef0f3] py-[2.8cqw] text-[#565d66]">
            {t.stories.element.answerHere}
          </span>
        </div>
      );
    case "SLIDER":
      return (
        <div className={card}>
          {element.question && <p className={question}>{element.question}</p>}
          <Track value={20} emoji={element.emoji} />
        </div>
      );
    case "LINK":
      return (
        <span className={pill}>
          <Link2 className="size-[5cqw] shrink-0" aria-hidden="true" />
          <span className="truncate">
            {element.text ?? siteOf(element.url)}
          </span>
        </span>
      );
    case "STICKER":
      return <StickerImage sticker={element.sticker} scale={element.scale} />;
    case "MENTION":
      return (
        <span className={pill}>
          <span className="truncate">@{element.username}</span>
        </span>
      );
  }
}

const Track = ({ value, emoji }: { value: number; emoji: string }) => (
  <span className="relative block h-[10cqw]">
    <span className="absolute inset-x-0 top-1/2 h-[2.4cqw] -translate-y-1/2 rounded-full bg-[#dfe3e8]" />
    <span
      className="absolute top-1/2 left-0 h-[2.4cqw] -translate-y-1/2 rounded-full bg-[linear-gradient(90deg,#ee2a7b,#6228d7)]"
      style={{ width: `${value}%` }}
    />
    <span
      className="absolute top-1/2 text-[8cqw] leading-none"
      style={{ left: `${value}%`, transform: `translate(-${value}%, -50%)` }}
    >
      {emoji}
    </span>
  </span>
);

type Send = (body: object, key: string) => Promise<StoryElement>;
type Props = {
  storyId: string;
  element: StoryElement;
  // Танҳо дигарон ва танҳо то 24 соат (008-AC17, 008-AC46).
  canAnswer: boolean;
  onAnswer: (element: StoryElement) => void;
  onError: (error: ApiError) => void;
  onTyping: (typing: boolean) => void;
  onLeave: () => void;
};

export function ElementView(props: Props) {
  const t = useT();
  const { element, storyId, onAnswer } = props;
  const send: Send = async (body, key) => {
    const answered = await api<StoryElement>(
      `/stories/${storyId}/elements/${element.id}/answers`,
      { method: "POST", headers: { "idempotency-key": key }, body },
    );
    onAnswer(answered);
    return answered;
  };
  switch (element.kind) {
    case "TEXT":
      return <StoryText element={element} />;
    case "DRAW":
      return null;
    case "QUIZ":
      return <Quiz {...props} element={element} send={send} />;
    case "COUNTDOWN":
      return <Countdown {...props} element={element} />;
    case "ADD_YOURS":
      return <AddYours {...props} element={element} />;
    case "POLL":
      return <Poll {...props} element={element} send={send} />;
    case "SLIDER":
      return <Slider {...props} element={element} send={send} />;
    case "QUESTION":
      return <Question {...props} element={element} send={send} />;
    case "LINK":
      return (
        <a
          href={element.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={`${element.text ?? ""} ${t.stories.element.link(siteOf(element.url))}`.trim()}
          className={pill}
        >
          <Link2 className="size-[5cqw] shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate">
              {element.text ?? siteOf(element.url)}
            </span>
            {element.text && (
              <span className="block truncate text-[3.4cqw] font-normal text-[#565d66]">
                {siteOf(element.url)}
              </span>
            )}
          </span>
        </a>
      );
    case "STICKER":
      return <StickerImage sticker={element.sticker} scale={element.scale} />;
    case "MENTION":
      return (
        <SafeLink
          href={`/${element.account.username}`}
          onNavigate={props.onLeave}
          className={pill}
        >
          <span className="truncate">@{element.account.username}</span>
        </SafeLink>
      );
  }
}

type Kind<K> = Props & {
  element: Extract<StoryElement, { kind: K }>;
  send: Send;
};

function Poll({ element, canAnswer, send, onError }: Kind<"POLL">) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const { options, answer, results } = element;
  const vote = async (choice: number) => {
    setPending(true);
    await send({ choice }, crypto.randomUUID()).catch(onError);
    setPending(false);
  };
  return (
    <div className={card}>
      {element.question && <p className={question}>{element.question}</p>}
      <div className="flex flex-col gap-[2cqw]">
        {options.map((option, index) =>
          canAnswer && answer === null ? (
            <button
              key={index}
              type="button"
              disabled={pending}
              aria-label={t.stories.element.vote(option)}
              onClick={() => vote(index)}
              className="min-h-[12cqw] rounded-[2.5cqw] bg-[#eef0f3] px-[3cqw] py-[2.5cqw] font-semibold break-words hover:bg-[#dfe3e8]"
            >
              {option}
            </button>
          ) : (
            <p
              key={index}
              data-option
              className="relative flex min-h-[12cqw] items-center gap-[2cqw] overflow-hidden rounded-[2.5cqw] bg-[#eef0f3] px-[3cqw] py-[2.5cqw] text-left font-semibold"
            >
              {results && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-[#c9d0ff]"
                  style={{ width: `${results[index]}%` }}
                />
              )}
              <span className="relative min-w-0 flex-1 break-words">
                {option}
              </span>
              {answer === index && (
                <>
                  <Check className="relative size-[5cqw]" aria-hidden="true" />
                  <span className="sr-only">{t.stories.element.yours}</span>
                </>
              )}
              {results && <span className="relative">{results[index]}%</span>}
            </p>
          ),
        )}
      </div>
    </div>
  );
}

function Slider({ element, canAnswer, send, onError }: Kind<"SLIDER">) {
  const t = useT();
  const [value, setValue] = useState(20);
  const [pending, setPending] = useState(false);
  // Бо клавиатура ҳар тирча қиматро иваз мекунад, пас фиристодан тугмаи худро дорад.
  const [byKeys, setByKeys] = useState(false);
  const { answer, average, emoji } = element;
  const commit = async (final: number) => {
    if (pending) return;
    setPending(true);
    await send({ value: final }, crypto.randomUUID()).catch(onError);
    setPending(false);
  };
  return (
    <div className={card}>
      {element.question && <p className={question}>{element.question}</p>}
      {canAnswer && answer === null ? (
        <>
          <span className="relative block">
            <Track value={value} emoji={emoji} />
            <input
              type="range"
              min={0}
              max={100}
              value={value}
              disabled={pending}
              aria-label={element.question ?? t.stories.element.slider}
              className="absolute inset-0 size-full cursor-pointer opacity-0 focus-visible:opacity-30"
              onChange={(event) => setValue(Number(event.target.value))}
              onKeyDown={() => setByKeys(true)}
              onPointerUp={(event) => commit(Number(event.currentTarget.value))}
            />
          </span>
          {byKeys && (
            <button
              type="button"
              disabled={pending}
              onClick={() => commit(value)}
              className="mt-[2cqw] min-h-[10cqw] w-full rounded-[2.5cqw] bg-primary font-semibold text-white"
            >
              {t.stories.element.send}
            </button>
          )}
        </>
      ) : (
        <>
          <Track value={answer ?? average ?? 0} emoji={emoji} />
          {answer !== null && (
            <p className="text-[3.6cqw]">
              {t.stories.element.yourAnswer(answer)}
            </p>
          )}
          {average !== null && (
            <p className="text-[3.6cqw] font-semibold">
              {t.stories.element.average(average)}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Question({
  element,
  canAnswer,
  send,
  onError,
  onTyping,
}: Kind<"QUESTION">) {
  const t = useT();
  const [text, setText] = useState("");
  const [state, setState] = useState<"edit" | "pending" | "sent">("edit");
  // Калид то қабули ҳамин матн як мемонад: такрор сабти дуюм намесозад (008-AC16).
  const key = useRef(crypto.randomUUID());
  const submit = async () => {
    if (!text.trim() || state === "pending") return;
    setState("pending");
    try {
      await send({ text }, key.current);
      key.current = crypto.randomUUID();
      setText("");
      setState("sent");
      onTyping(false);
    } catch (error) {
      setState("edit");
      onError(error as ApiError);
    }
  };
  return (
    <form
      className={card}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <p className={question}>{element.question}</p>
      {state === "sent" ? (
        <>
          <p role="status" className="py-[2cqw] font-semibold">
            {t.stories.element.sent}
          </p>
          <button
            type="button"
            className="min-h-[9cqw] font-semibold text-primary"
            onClick={() => setState("edit")}
          >
            {t.stories.element.another}
          </button>
        </>
      ) : (
        canAnswer && (
          <>
            <input
              value={text}
              maxLength={200}
              readOnly={state === "pending"}
              aria-label={t.stories.element.answerHere}
              placeholder={t.stories.element.answerHere}
              className="min-h-[12cqw] w-full rounded-[2.5cqw] bg-[#eef0f3] px-[3cqw] text-[max(16px,4.2cqw)] placeholder:text-[#565d66]"
              onFocus={() => onTyping(true)}
              onBlur={() => onTyping(false)}
              onChange={(event) => {
                key.current = crypto.randomUUID();
                setText(event.target.value);
              }}
            />
            {text.trim() && (
              <button
                type="submit"
                disabled={state === "pending"}
                className={cn(
                  "mt-[2cqw] min-h-[11cqw] w-full rounded-[2.5cqw] bg-primary font-semibold text-white disabled:opacity-60",
                )}
              >
                {t.stories.element.send}
              </button>
            )}
          </>
        )
      )}
    </form>
  );
}
