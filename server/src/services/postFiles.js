// Файлҳои постҳо: худи файл, Cover, садои аслӣ ва ҳамаи Remix-ҳо, ки бе асл намемонанд (R-085).
// Remix-и Remix манъ аст, пас як зина кифоя аст.
async function collect(db, where) {
  const posts = await db.post.findMany({
    where: { OR: [where, { remixOf: where }] },
    select: {
      id: true,
      edit: { select: { coverMediaId: true } },
      clips: { select: { mediaId: true } },
      ownAudio: { select: { mediaId: true } },
      media: { select: { coverImageId: true } },
    },
  });
  const ids = posts.map((post) => post.id);
  const extra = posts.flatMap(({ edit, clips, ownAudio, media }) =>
    [
      edit?.coverMediaId,
      ownAudio?.mediaId,
      ...clips.map((clip) => clip.mediaId),
      ...media.map((file) => file.coverImageId),
    ].filter(Boolean),
  );
  const files = await db.media.findMany({
    where: { OR: [{ postId: { in: ids } }, { id: { in: extra } }] },
    select: mediaKeys,
  });
  return { ids, files };
}

export const mediaKeys = {
  id: true,
  objectKey: true,
  displayKey: true,
  posterKey: true,
};
export const keysOf = (files) =>
  files
    .flatMap((m) => [m.objectKey, m.displayKey, m.posterKey])
    .filter(Boolean);

export const postFiles = async (db, where) => (await collect(db, where)).files;

// Калидҳоро медиҳад: файлҳои диск танҳо баъди commit нест мешаванд.
export async function deletePosts(tx, where) {
  const { ids, files } = await collect(tx, where);
  await tx.post.deleteMany({ where: { id: { in: ids } } });
  await tx.media.deleteMany({
    where: { id: { in: files.map((file) => file.id) } },
  });
  return keysOf(files);
}
