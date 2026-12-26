import { appError, invalid } from "../utils/errors.js";
import { readRequired } from "./caption.js";
import { readLink } from "./profile.js";
import { notBlocked } from "./relations.js";

const MAX_QUESTION = 80;
const MAX_CHOICE = 24;
const MAX_LINK_TEXT = 30;
const MAX_MENTIONS = 10;
const MAX_STICKERS = 10;
// Расмҳо: client/public/stickers/<ном>.svg
export const STICKERS = [
  "heart",
  "star",
  "fire",
  "sun",
  "smile",
  "flower",
  "crown",
  "bolt",
  "balloon",
  "coffee",
];

const optional = (value, max) =>
  value === undefined || value === null || !String(value).trim()
    ? null
    : readRequired(value, "elements", max);
const segments = new Intl.Segmenter("en", { granularity: "grapheme" });
function readEmoji(value) {
  if (
    typeof value !== "string" ||
    value.length > 30 ||
    [...segments.segment(value)].length !== 1 ||
    !/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(value)
  )
    throw invalid("elements");
  return value;
}

const READ = {
  QUESTION: ({ question }) => ({
    question: readRequired(question, "elements", MAX_QUESTION),
  }),
  POLL: ({ question, options }) => {
    if (!Array.isArray(options) || options.length < 2 || options.length > 4)
      throw invalid("elements");
    return {
      question: optional(question, MAX_QUESTION),
      options: options.map((text) =>
        readRequired(text, "elements", MAX_CHOICE),
      ),
    };
  },
  SLIDER: ({ question, emoji }) => ({
    question: optional(question, MAX_QUESTION),
    emoji: readEmoji(emoji),
  }),
  LINK: ({ url, text }) => ({
    url: readLink(url, "elements"),
    text: optional(text, MAX_LINK_TEXT),
  }),
  MENTION: () => ({}),
  STICKER: ({ sticker, scale = 1 }) => {
    if (!STICKERS.includes(sticker)) throw appError(409, "STICKER_UNAVAILABLE");
    if (typeof scale !== "number" || !(scale >= 0.5 && scale <= 3))
      throw invalid("elements");
    return { sticker, scale };
  },
};

const place = (value) => {
  if (typeof value !== "number" || !(value >= 0 && value <= 1))
    throw invalid("elements");
  return value;
};

// Рӯйхати элементҳо: аз ҳар навъ якто, @mention то 10 (008-AC8, 008-AC11, 008-AC12).
export async function readElements(db, authorId, input = []) {
  if (!Array.isArray(input)) throw invalid("elements");
  const elements = input.map((item) => {
    if (!Object.hasOwn(READ, item?.kind)) throw invalid("elements");
    if (item.kind === "MENTION" && typeof item.accountId !== "string")
      throw invalid("elements");
    return {
      kind: item.kind,
      x: place(item.x),
      y: place(item.y),
      data: READ[item.kind](item),
      accountId: item.kind === "MENTION" ? item.accountId : null,
    };
  });
  const people = elements.filter((e) => e.kind === "MENTION");
  const stickers = elements.filter((e) => e.kind === "STICKER");
  if (stickers.length > MAX_STICKERS) throw invalid("elements", "TOO_MANY");
  const others = elements.filter(
    (e) => e.kind !== "MENTION" && e.kind !== "STICKER",
  );
  const ids = new Set(people.map((e) => e.accountId));
  if (new Set(others.map((e) => e.kind)).size !== others.length)
    throw invalid("elements", "TOO_MANY");
  if (people.length > MAX_MENTIONS || ids.size !== people.length)
    throw invalid("elements", "TOO_MANY");
  if (ids.size) {
    const found = await db.account.count({
      where: { AND: [{ id: { in: [...ids] } }, notBlocked(authorId)] },
    });
    if (found !== ids.size) throw invalid("elements");
  }
  return elements;
}

export const elementInclude = {
  orderBy: { id: "asc" },
  include: { account: { select: { id: true, username: true } } },
};

// Элементҳо барои як бинанда. Натиҷа танҳо ба муаллиф ва ба онҳое меравад, ки ҷавоб додаанд (008-AC13, 008-AC14).
export async function elementDtos(db, viewerId, stories) {
  const all = stories.flatMap((story) =>
    story.elements.map((element) => ({ ...element, authorId: story.authorId })),
  );
  const ids = all.map((element) => element.id);
  if (!ids.length) return new Map(stories.map((story) => [story.id, []]));
  const mentioned = all.map((element) => element.accountId).filter(Boolean);
  const authors = [...new Set(all.map((element) => element.authorId))];
  const [own, people, ...answers] = await Promise.all([
    db.storyAnswer.findMany({
      where: { elementId: { in: ids }, accountId: viewerId, slot: "" },
    }),
    mentioned.length
      ? db.account.findMany({
          where: { AND: [{ id: { in: mentioned } }, notBlocked(viewerId)] },
          select: { id: true },
        })
      : [],
    // Ҷавоби ҳисоби хомӯш ё басташуда ба натиҷа намедарояд (008-AC48).
    ...authors.map((authorId) =>
      db.storyAnswer.groupBy({
        by: ["elementId", "choice", "value"],
        where: {
          slot: "",
          element: {
            id: { in: ids },
            kind: { in: ["POLL", "SLIDER"] },
            story: { authorId },
          },
          account: notBlocked(authorId),
        },
        _count: { _all: true },
      }),
    ),
  ]);
  const groups = Map.groupBy(answers.flat(), (row) => row.elementId);
  const mine = new Map(own.map((row) => [row.elementId, row]));
  const visible = new Set(people.map((row) => row.id));
  const toDto = (element) => {
    const { id, kind, x, y, data, account, authorId } = element;
    const base = { id, kind, x, y, ...data };
    if (kind === "MENTION") return { ...base, account };
    if (kind !== "POLL" && kind !== "SLIDER") return base;
    const answer = mine.get(id);
    const rows = groups.get(id) ?? [];
    const total = rows.reduce((sum, row) => sum + row._count._all, 0);
    const open = authorId === viewerId || Boolean(answer);
    if (kind === "SLIDER")
      return {
        ...base,
        answer: answer?.value ?? null,
        average:
          open && total
            ? Math.round(
                rows.reduce((sum, r) => sum + r.value * r._count._all, 0) /
                  total,
              )
            : null,
      };
    const votes = (choice) =>
      rows.find((row) => row.choice === choice)?._count._all ?? 0;
    return {
      ...base,
      answer: answer?.choice ?? null,
      results: open
        ? data.options.map((_, choice) =>
            total ? Math.round((votes(choice) / total) * 100) : 0,
          )
        : null,
    };
  };
  return new Map(
    stories.map((story) => [
      story.id,
      all
        .filter(
          (element) =>
            element.storyId === story.id &&
            (element.kind !== "MENTION" || visible.has(element.accountId)),
        )
        .map(toDto),
    ]),
  );
}

export function readAnswer(element, { choice, value, text }) {
  const whole = (number, max) => {
    if (!Number.isInteger(number) || number < 0 || number > max)
      throw invalid("answer");
    return number;
  };
  if (element.kind === "POLL")
    return { choice: whole(choice, element.data.options.length - 1) };
  if (element.kind === "SLIDER") return { value: whole(value, 100) };
  if (element.kind === "QUESTION")
    return { text: readRequired(text, "answer", 200) };
  throw invalid("answer");
}
