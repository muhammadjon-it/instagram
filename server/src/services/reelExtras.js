import { canTemplate } from "./reelClips.js";
import { trialStats } from "./trial.js";
import { audioInclude, toAudio, usableAudio } from "./audioAccess.js";

// Он чи танҳо Reel дорад: садо, асли Remix, иҷозатҳо ва ҳолати худи бинанда. Map(id → маълумоти Reel).
export async function readReelExtras(db, viewerId, ids) {
  if (!ids.length) return new Map();
  const rows = await db.post.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      authorId: true,
      state: true,
      trial: true,
      allowTemplate: true,
      inFeed: true,
      allowDownload: true,
      allowRemix: true,
      topics: { select: { topic: true } },
      author: { select: { visibility: true } },
      remixOf: {
        select: {
          id: true,
          allowDownload: true,
          author: { select: { id: true, username: true } },
        },
      },
      audioId: true,
      ownAudio: { select: { id: true } },
      edit: {
        select: {
          withAudio: true,
          videoVolume: true,
          audioVolume: true,
          subtitles: true,
        },
      },
      preferences: {
        where: { accountId: viewerId },
        select: { kind: true },
      },
    },
  });
  // Садо хомӯш карда шудааст (018-AC13): номи садои аслӣ низ намебарояд.
  const silent = ({ edit }) =>
    edit && !edit.withAudio && !edit.videoVolume && !edit.audioVolume;
  const audioOf = (row) =>
    silent(row) ? null : (row.audioId ?? row.ownAudio?.id ?? null);
  const audios = await db.audio.findMany({
    where: {
      AND: [
        { id: { in: rows.map(audioOf).filter(Boolean) } },
        usableAudio(viewerId),
      ],
    },
    include: audioInclude,
  });
  const trials = await trialStats(
    db,
    rows
      .filter((row) => row.trial && row.authorId === viewerId)
      .map((row) => row.id),
  );
  return new Map(
    rows.map((row) => {
      const audio = audios.find(({ id }) => id === audioOf(row));
      return [
        row.id,
        {
          inFeed: row.inFeed,
          allowDownload: row.allowDownload,
          allowRemix: row.allowRemix,
          allowTemplate: row.allowTemplate,
          canTemplate: canTemplate(row),
          // Омори Trial танҳо ба муаллиф (022-AC11). Дигарон ҳатто навъашро намедонанд.
          trial: trials.get(row.id) ?? null,
          hasSubtitles: Boolean(row.edit?.subtitles?.length),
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
      ];
    }),
  );
}

// Remix видеои аслиро низ дорад, пас иҷозати ҳарду муаллиф лозим аст.
export const canDownload = (row) =>
  row.state === "PUBLISHED" &&
  row.allowDownload &&
  (!row.remixOf || row.remixOf.allowDownload);
