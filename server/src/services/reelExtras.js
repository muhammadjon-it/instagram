import { audioInclude, toAudio, usableAudio } from "./audioAccess.js";

// Он чи танҳо Reel дорад: садо, асли Remix, иҷозатҳо ва ҳолати худи бинанда. Map(id → { reel, followStatus }).
export async function readReelExtras(db, viewerId, ids) {
  if (!ids.length) return new Map();
  const rows = await db.post.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      state: true,
      inFeed: true,
      allowDownload: true,
      allowRemix: true,
      topics: { select: { topic: true } },
      author: {
        select: {
          visibility: true,
          followers: {
            where: { followerId: viewerId },
            select: { status: true },
          },
        },
      },
      remixOf: {
        select: {
          id: true,
          allowDownload: true,
          author: { select: { id: true, username: true } },
        },
      },
      audioId: true,
      ownAudio: { select: { id: true } },
      edit: { select: { withAudio: true } },
      preferences: {
        where: { accountId: viewerId },
        select: { kind: true },
      },
    },
  });
  const audioOf = (row) => row.audioId ?? row.ownAudio?.id ?? null;
  const audios = await db.audio.findMany({
    where: {
      AND: [
        { id: { in: rows.map(audioOf).filter(Boolean) } },
        usableAudio(viewerId),
      ],
    },
    include: audioInclude,
  });
  return new Map(
    rows.map((row) => {
      const audio = audios.find(({ id }) => id === audioOf(row));
      return [
        row.id,
        {
          followStatus: row.author.followers[0]?.status ?? null,
          reel: {
            inFeed: row.inFeed,
            allowDownload: row.allowDownload,
            allowRemix: row.allowRemix,
            canDownload: canDownload(row),
            canRemix:
              row.state === "PUBLISHED" &&
              row.author.visibility === "PUBLIC" &&
              row.allowRemix &&
              !row.remixOf,
            remixOf: row.remixOf && {
              id: row.remixOf.id,
              author: row.remixOf.author,
            },
            // null бо audioLost: садо интихоб шуда буд, вале барои бинанда дастнорас аст.
            audio: audio ? toAudio(audio) : null,
            audioLost: !audio && Boolean(audioOf(row) || row.edit?.withAudio),
            topics: row.topics.map(({ topic }) => topic),
            preference: row.preferences[0]?.kind ?? null,
          },
        },
      ];
    }),
  );
}

// Remix видеои аслиро низ дорад, пас иҷозати ҳарду муаллиф лозим аст.
export const canDownload = (row) =>
  row.state === "PUBLISHED" &&
  row.allowDownload &&
  (!row.remixOf || row.remixOf.allowDownload);
