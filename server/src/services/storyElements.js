import { appError, invalid } from "../utils/errors.js";
import { readRequired } from "./caption.js";
import { readLink } from "./profile.js";
import { notBlocked } from "./relations.js";
import { readChain } from "./storyChain.js";
import { requireTaggable } from "./tagPolicy.js";

const MAX_QUESTION = 80;
const MAX_CHOICE = 24;
const MAX_LINK_TEXT = 30;
const MAX_MENTIONS = 10;
const MAX_STICKERS = 10;
const MAX_TEXTS = 10;
const MAX_TEXT = 200;
const MAX_NAME = 40;
const MAX_STROKES = 200;
const MAX_POINTS = 6000;
const YEAR_MS = 366 * 24 * 60 * 60_000;
// Дар клиент: client/src/features/stories/TextStyle.ts
const FONTS = ["classic", "serif", "typewriter", "handwriting", "strong"];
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

const readColor = (value) => {
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value))
    throw invalid("elements");
  return value.toLowerCase();
};
const readNumber = (value, min, max) => {
  if (typeof value !== "number" || !(value >= min && value <= max))
    throw invalid("elements");
  return value;
};
function readOptions(options) {
  if (!Array.isArray(options) || options.length < 2 || options.length > 4)
    throw invalid("elements");
  return options.map((text) => readRequired(text, "elements", MAX_CHOICE));
}
// Хатҳои қалам: нуқтаҳо ҳиссаи чорчӯбаанд (0–1), пас дар ҳар экран дар ҳамон ҷойанд (R-160).
function readStrokes(strokes) {
  if (!Array.isArray(strokes) || !strokes.length) throw invalid("elements");
  const total = strokes.reduce((sum, s) => sum + (s?.points?.length ?? 0), 0);
  if (strokes.length > MAX_STROKES || total > MAX_POINTS * 2)
    throw invalid("elements", "TOO_MANY");
  return strokes.map(({ color, width, points }) => {
    if (!Array.isArray(points) || points.length < 2 || points.length % 2)
      throw invalid("elements");
    return {
      color: readColor(color),
      width: readNumber(width, 0.002, 0.1),
      points: points.map(
        (value) => Math.round(readNumber(value, 0, 1) * 1000) / 1000,
      ),
    };
  });
}

const READ = {
  QUIZ: ({ question, options, correct }) => {
    const answers = readOptions(options);
    if (!Number.isInteger(correct) || !(correct >= 0) || !answers[correct])
      throw invalid("elements");
    return {
      question: readRequired(question, "elements", MAX_QUESTION),
      options: answers,
      correct,
    };
  },
  COUNTDOWN: ({ name, endsAt }) => {
    const time = typeof endsAt === "string" ? new Date(endsAt) : null;
    if (!time || Number.isNaN(time.getTime()) || !endsAt.endsWith("Z"))
      throw invalid("elements");
    if (time - Date.now() > YEAR_MS) throw invalid("elements", "TOO_LATE");
    return {
      name: readRequired(name, "elements", MAX_NAME),
      endsAt: time.toISOString(),
    };
  },
  ADD_YOURS: () => ({}),
  TEXT: ({ text, font, color, background, size }) => {
    if (!FONTS.includes(font)) throw invalid("elements");
    return {
      text: readRequired(text, "elements", MAX_TEXT),
      font,
      color: readColor(color),
      background:
        background === undefined || background === null
          ? null
          : readColor(background),
      size: readNumber(size, 0.5, 3),
    };
  },
  DRAW: ({ strokes }) => ({ strokes: readStrokes(strokes) }),
  QUESTION: ({ question }) => ({
    question: readRequired(question, "elements", MAX_QUESTION),
  }),
  POLL: ({ question, options }) => ({
    question: optional(question, MAX_QUESTION),
    options: readOptions(options),
  }),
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

// Чанд элементи як навъ мумкин аст. Дигарон якто (008-AC8, 008-AC11, 008-AC12).
const MANY = {
  MENTION: MAX_MENTIONS,
  STICKER: MAX_STICKERS,
  TEXT: MAX_TEXTS,
};

// old: элементҳои Story-и мавҷуд ҳангоми таҳрир. id дар натиҷа танҳо барои онҳост.
export async function readElements(db, authorId, input = [], old = []) {
  if (!Array.isArray(input)) throw invalid("elements");
  const elements = input.map((item) => {
    if (!Object.hasOwn(READ, item?.kind)) throw invalid("elements");
    if (item.kind === "MENTION" && typeof item.accountId !== "string")
      throw invalid("elements");
    const before = old.find((one) => one.id === item.id);
    if (old.length && item.id !== undefined && before?.kind !== item.kind)
      throw invalid("elements");
    const data = READ[item.kind](item);
    if (data.endsAt && !before && new Date(data.endsAt) <= new Date())
      throw invalid("elements", "TOO_SOON");
    return {
      ...(before && { id: before.id }),
      kind: item.kind,
      x: place(item.x),
      y: place(item.y),
      data,
      accountId: item.kind === "MENTION" ? item.accountId : null,
    };
  });
  const people = elements.filter((e) => e.kind === "MENTION");
  for (const [kind, rows] of Map.groupBy(elements, (e) => e.kind))
    if (rows.length > (MANY[kind] ?? 1)) throw invalid("elements", "TOO_MANY");
  const ids = new Set(people.map((e) => e.accountId));
  const known = elements.map((e) => e.id).filter(Boolean);
  if (ids.size !== people.length || new Set(known).size !== known.length)
    throw invalid("elements", "TOO_MANY");
  if (ids.size) {
    const found = await db.account.count({
      where: { AND: [{ id: { in: [...ids] } }, notBlocked(authorId)] },
    });
    if (found !== ids.size) throw invalid("elements");
    const known = new Set(old.map((one) => one.accountId));
    await requireTaggable(
      db,
      authorId,
      [...ids].filter((id) => !known.has(id)),
    );
  }
  for (const [index, element] of elements.entries()) {
    if (element.kind !== "ADD_YOURS") continue;
    const before = old.find((one) => one.id === element.id);
    // Мавзӯи занҷир баъди нашр иваз намешавад: дигарон аллакай ба он пайвастаанд.
    const chain = before
      ? { id: before.chainId, prompt: before.data.prompt }
      : await readChain(db, authorId, input[index]);
    element.chainId = chain.id;
    element.data = { prompt: chain.prompt };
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
  const [reminders, own, people, ...answers] = await Promise.all([
    db.storyReminder.findMany({
      where: { elementId: { in: ids }, accountId: viewerId },
      select: { elementId: true },
    }),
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
            kind: { in: ["POLL", "SLIDER", "QUIZ"] },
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
    const { id, kind, x, y, account, authorId, chainId } = element;
    // Ҷавоби дурусти Quiz то интихоби бинанда берун намеравад (R-157).
    const { correct, ...data } = element.data;
    const base = { id, kind, x, y, ...data };
    if (kind === "MENTION") return { ...base, account };
    if (kind === "ADD_YOURS") return { ...base, chainId };
    if (kind === "COUNTDOWN")
      return {
        ...base,
        reminded: reminders.some(({ elementId }) => elementId === id),
      };
    if (!["POLL", "SLIDER", "QUIZ"].includes(kind)) return base;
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
    const results = () =>
      data.options.map((_, choice) =>
        total ? Math.round((votes(choice) / total) * 100) : 0,
      );
    if (kind === "QUIZ")
      return {
        ...base,
        answer: answer?.choice ?? null,
        correct: open ? correct : null,
        // Натиҷаи викторинаро танҳо муаллиф мебинад.
        results: authorId === viewerId ? results() : null,
      };
    return {
      ...base,
      answer: answer?.choice ?? null,
      results: open ? results() : null,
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
  if (element.kind === "POLL" || element.kind === "QUIZ")
    return { choice: whole(choice, element.data.options.length - 1) };
  if (element.kind === "SLIDER") return { value: whole(value, 100) };
  if (element.kind === "QUESTION")
    return { text: readRequired(text, "answer", 200) };
  throw invalid("answer");
}
