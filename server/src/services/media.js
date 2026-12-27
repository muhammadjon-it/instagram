import { viewablePosts } from "./access.js";
import { isVisible } from "./accountState.js";
import { usableAudio } from "./audioAccess.js";
import { viewableStories } from "./storyAccess.js";
import { appError, forbidden, notFound } from "../utils/errors.js";

// Файлҳое, ки соҳибашон пеш аз коркард бояд бубинад ё шунавад: Draft-и Reel, Cover ва аудиои худаш.
const EARLY = ["audio", "reel-cover"];

// Файл танҳо тавассути маводе кушода мешавад, ки бинанда ҳуқуқи дидани онро дорад.
async function openMedia(db, id, viewerId) {
  const media = await db.media.findUnique({
    where: { id },
    include: {
      post: { select: { id: true, state: true } },
      audio: { select: { id: true } },
      reelClip: { select: { postId: true } },
      stories: {
        where: viewableStories(viewerId),
        select: { id: true },
        take: 1,
      },
      messages: {
        where: {
          conversation: { participants: { some: { accountId: viewerId } } },
        },
        select: {
          seq: true,
          conversation: {
            select: {
              participants: {
                where: { accountId: viewerId },
                select: { leftSeq: true },
              },
            },
          },
        },
        take: 1,
      },
      groupPhotos: {
        where: { participants: { some: { accountId: viewerId } } },
        select: { id: true },
        take: 1,
      },
      owner: {
        select: {
          state: true,
          role: true,
          profile: { select: { avatarMediaId: true } },
          restrictions: {
            where: { targetId: viewerId, blocked: true },
            select: { ownerId: true },
          },
        },
      },
    },
  });
  if (!media) throw forbidden();
  const isOwner = media.ownerId === viewerId;
  const isDraft =
    isOwner &&
    (media.post?.state === "DRAFT" || Boolean(media.draftId ?? media.reelClip));
  // Касе, ки бинандаро бастааст, аксашро низ нишон намедиҳад (R-123).
  const isAvatar =
    isVisible(media.owner) &&
    media.owner.profile?.avatarMediaId === id &&
    !media.owner.restrictions.length;
  // Файли паёми баъди баромадан аз гурӯҳ баста аст (014-AC5).
  const inChat = media.messages.some(({ seq, conversation }) =>
    conversation.participants.some(
      ({ leftSeq }) => leftSeq === null || seq <= leftSeq,
    ),
  );
  // Қоидаи Story (24 соат, Close Friends, Highlight) дар худи дархост санҷида шуд.
  if (
    !isDraft &&
    !isAvatar &&
    !inChat &&
    !media.groupPhotos.length &&
    !media.stories.length
  ) {
    const open = (model, rowId, where) =>
      db[model].count({ where: { AND: [{ id: rowId }, where] } });
    // Барои соҳиб низ: Remix-и асли пинҳоншуда ва садои он баста аст (R-085).
    const allowed = media.post
      ? await open("post", media.post.id, viewablePosts(viewerId))
      : media.audio
        ? await open("audio", media.audio.id, usableAudio(viewerId))
        : isOwner;
    if (!allowed) throw forbidden();
  }
  const early = isDraft || (isOwner && EARLY.includes(media.kind));
  if (media.state !== "PUBLISHED" && !(early && media.objectKey))
    throw appError(409, "MEDIA_NOT_READY");
  return media;
}

export async function readableMedia(db, id, viewerId) {
  const media = await openMedia(db, id, viewerId);
  return {
    objectKey: media.displayKey ?? media.objectKey,
    mimeType: media.displayMimeType ?? media.mimeType,
  };
}

// Cover бо ҳамон ҳуқуқи худи видео кушода мешавад (010-AC36).
export async function readablePoster(db, id, viewerId) {
  const { posterKey } = await openMedia(db, id, viewerId);
  if (!posterKey) throw notFound();
  return { objectKey: posterKey, mimeType: "image/webp" };
}
