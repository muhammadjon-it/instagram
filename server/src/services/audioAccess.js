import { appError } from "../utils/errors.js";
import { openAccount, remixOpen, viewablePosts } from "./access.js";
import { viewableStories } from "./storyAccess.js";

const shown = (viewerId) => ({
  AND: [{ state: "PUBLISHED" }, viewablePosts(viewerId)],
});

// Ягона қоидаи «кӣ ин садоро мешунавад ва истифода мебарад» (010-AC18):
// садои аслӣ — то даме ки худи Reel кушода аст; файли боркарда — агар он дар Reel-и кушода садо диҳад.
export const usableAudio = (viewerId) => ({
  OR: [
    { kind: "LIBRARY" },
    {
      ownerId: viewerId,
      OR: [{ sourcePostId: null }, { sourcePost: remixOpen(viewerId) }],
    },
    { kind: "ORIGINAL", sourcePost: shown(viewerId) },
    {
      kind: "UPLOAD",
      owner: openAccount(viewerId),
      media: { state: "PUBLISHED" },
      OR: [
        { posts: { some: shown(viewerId) } },
        { stories: { some: viewableStories(viewerId) } },
      ],
    },
  ],
});

export const audioInclude = {
  media: { select: { id: true, durationMs: true } },
  owner: {
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarMediaId: true } },
    },
  },
};
export const toAudio = (row) => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  // Оҳанги китобхона соҳиб ва Media надорад (ADR-0041).
  owner: row.owner && {
    id: row.owner.id,
    username: row.owner.username,
    displayName: row.owner.profile?.displayName ?? null,
    avatarMediaId: row.owner.profile?.avatarMediaId ?? null,
  },
  durationMs: row.media?.durationMs ?? row.durationMs,
  url: row.media ? `/api/media/${row.media.id}` : `/library/${row.file}`,
});

// Садои интихобшуда барои нашр. Дастнорас: 409, то корбар дигарашро интихоб кунад (R-133).
export async function requireAudio(db, accountId, id) {
  const row =
    typeof id === "string" &&
    (await db.audio.findFirst({
      where: { AND: [{ id }, usableAudio(accountId)] },
      include: audioInclude,
    }));
  if (!row) throw appError(409, "AUDIO_UNAVAILABLE");
  return row;
}

// Садои интихобшуда пеш аз ҳар оғози коркард аз нав санҷида мешавад (010-AC25).
export async function recheckAudio(tx, { id, authorId, audioId }) {
  const edit = await tx.reelEdit.findUnique({ where: { postId: id } });
  if (edit?.withAudio) await requireAudio(tx, authorId, audioId);
}
