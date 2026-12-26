import { appError, forbidden, invalid } from "../utils/errors.js";
import { visibleAccount } from "./accountState.js";
import { viewablePosts } from "./access.js";
import {
  audioInclude,
  requireAudio,
  toAudio,
  usableAudio,
} from "./audioAccess.js";
import { readText } from "./caption.js";
import { notify, withdraw } from "./notify.js";
import { notBlocked } from "./relations.js";
import { requireTaggable } from "./tagPolicy.js";

export const MAX_PEOPLE = 20;
const MAX_PLACE = 100;

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const unit = (value, field) => {
  if (typeof value !== "number" || !(value >= 0 && value <= 1))
    throw invalid(field);
  return value;
};

export function readPlace(value) {
  if (value === undefined || value === null) return null;
  const text = readText(value, "place", MAX_PLACE);
  return text ? text.replace(/\s+/g, " ").trim() : null;
}

// Қайди одамон (017-AC6): акс бо нуқта, видео бе нуқта. Танҳо ҳисоби фаъол ва бе Block.
export async function readPeople(tx, authorId, input, media) {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input)) throw invalid("people");
  if (input.length > MAX_PEOPLE) throw invalid("people", "MAX");
  const rows = input.map((item) => {
    if (!isObject(item) || typeof item.accountId !== "string")
      throw invalid("people");
    if (item.mediaId === undefined || item.mediaId === null)
      return { accountId: item.accountId };
    const file = media.find((row) => row.id === item.mediaId);
    if (!file || file.kind !== "post-image") throw invalid("people");
    return {
      accountId: item.accountId,
      mediaId: file.id,
      x: unit(item.x, "people"),
      y: unit(item.y, "people"),
    };
  });
  const ids = rows.map((row) => row.accountId);
  if (new Set(ids).size !== ids.length) throw invalid("people");
  const found = await tx.account.count({
    where: { AND: [{ id: { in: ids } }, notBlocked(authorId), visibleAccount] },
  });
  if (found !== ids.length) throw invalid("people");
  const manual = await requireTaggable(tx, authorId, ids);
  return rows.map((row) => ({ ...row, approved: !manual.has(row.accountId) }));
}

// Мусиқии интихобшуда. Дастнорас: 409 AUDIO_UNAVAILABLE ва чизе сохта намешавад (017-AC15).
export async function readMusic(tx, authorId, input) {
  if (input === undefined || input === null)
    return { audioId: null, audioStartMs: 0 };
  if (!isObject(input)) throw invalid("audio");
  const row = await requireAudio(tx, authorId, input.id);
  const length = row.media?.durationMs ?? row.durationMs ?? 1;
  const start = input.startMs ?? 0;
  if (!Number.isInteger(start) || start < 0 || start >= length)
    throw invalid("audio");
  return { audioId: row.id, audioStartMs: start };
}

// Муқоваи видеои пост: кадр { atMs } ё акси худи муаллиф { mediaId } (017-AC1).
export async function readFileCover(tx, authorId, cover, file) {
  if (cover === undefined || cover === null) return {};
  if (!isObject(cover) || !file.mimeType.startsWith("video/"))
    throw invalid("cover");
  if (cover.mediaId === undefined || cover.mediaId === null) {
    const atMs = cover.atMs ?? 0;
    if (!Number.isInteger(atMs) || atMs < 0 || atMs > (file.durationMs ?? 0))
      throw invalid("cover");
    return { coverAtMs: atMs };
  }
  const image =
    typeof cover.mediaId === "string" &&
    (await tx.media.findUnique({ where: { id: cover.mediaId } }));
  if (image?.ownerId !== authorId || image.kind !== "reel-cover")
    throw invalid("cover");
  if (!image.objectKey) throw appError(409, "UPLOAD_INCOMPLETE");
  return { coverImageId: image.id };
}

// Одамони қайдшуда хабар мегиранд, танҳо агар худи постро дида тавонанд (017-AC7).
export async function notifyTags(tx, { id, authorId }) {
  const rows = await tx.postPerson.findMany({
    where: { postId: id },
    select: { accountId: true },
  });
  const people = [];
  for (const { accountId } of rows)
    if (
      await tx.post.count({
        where: { AND: [{ id }, viewablePosts(accountId)] },
      })
    )
      people.push(accountId);
  if (people.length)
    await notify(tx, people, {
      kind: "POST_TAG",
      actorId: authorId,
      postId: id,
    });
}

// Иҷозат ба Tagged ва илова ба тӯри худ (R-156).
export async function updateMyTag(db, accountId, postId, input) {
  const data = {};
  for (const key of ["approved", "onGrid"]) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== "boolean") throw invalid(key);
    data[key] = input[key];
  }
  if (!Object.keys(data).length) throw invalid("approved");
  // Ба тӯр танҳо пости тасдиқшуда меравад.
  if (data.onGrid) data.approved = true;
  if (data.approved === false) data.onGrid = false;
  const { count } = await db.postPerson.updateMany({
    where: { postId, accountId, post: viewablePosts(accountId) },
    data,
  });
  if (!count) throw forbidden();
  return { id: postId, ...data };
}

export async function removeMyTag(db, accountId, postId) {
  const { count } = await db.postPerson.deleteMany({
    where: { postId, accountId },
  });
  if (count) {
    const post = await db.post.findUnique({ where: { id: postId } });
    await withdraw(db, {
      kind: "POST_TAG",
      actorId: post.authorId,
      recipientId: accountId,
      postId,
    });
  }
  return { id: postId };
}

// Ҷой, қайдҳо, мавзӯъҳо ва мусиқии постҳои як саҳифа барои як бинанда.
export async function readDetails(db, viewerId, ids) {
  const rows = await db.post.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      kind: true,
      audioId: true,
      audioStartMs: true,
      topics: { select: { topic: true } },
      people: {
        where: { account: { AND: [notBlocked(viewerId), visibleAccount] } },
        orderBy: [{ createdAt: "asc" }, { accountId: "asc" }],
        include: { account: { select: { username: true } } },
      },
    },
  });
  const wanted = rows.filter((row) => row.kind !== "REEL" && row.audioId);
  const tracks = wanted.length
    ? await db.audio.findMany({
        where: {
          AND: [
            { id: { in: wanted.map((row) => row.audioId) } },
            usableAudio(viewerId),
          ],
        },
        include: audioInclude,
      })
    : [];
  return new Map(
    rows.map((row) => {
      const track =
        row.kind !== "REEL" && tracks.find((one) => one.id === row.audioId);
      return [
        row.id,
        {
          topics: row.topics.map((one) => one.topic),
          people: row.people.map((one) => ({
            accountId: one.accountId,
            username: one.account.username,
            mediaId: one.mediaId,
            x: one.x,
            y: one.y,
            ...(one.accountId === viewerId && {
              approved: one.approved,
              onGrid: one.onGrid,
            }),
          })),
          audio: track
            ? { ...toAudio(track), startMs: row.audioStartMs }
            : null,
        },
      ];
    }),
  );
}
