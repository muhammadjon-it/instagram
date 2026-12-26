// Навиштан ба база ва нест кардан. Қайди ҳар сатри санҷишӣ: id бо "mock_" сар мешавад.
import { copyFile, link, mkdir, rm, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { probeMedia } from "../../server/src/media/probe.js";
import { FOLDER, listFiles } from "./files.mjs";
import { accounts } from "./accounts.mjs";

const PREFIX = "mock_";
const mock = { startsWith: PREFIX };
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

// Дар production ва дар базаи интернетӣ (Neon) кор намекунад.
export function assertLocal(env) {
  if (env.NODE_ENV === "production")
    throw new Error("Маълумоти санҷишӣ дар production манъ аст");
  const url = env.DATABASE_URL ?? "";
  if (!URL.canParse(url) || !LOCAL.has(new URL(url).hostname))
    throw new Error("DATABASE_URL бояд базаи ҳамин компютер бошад");
}

// Файлҳоро ба анбори хусусии сервер мепайвандад, то дастрасиро /api/media санҷад.
export async function storeFiles(mediaRoot) {
  await mkdir(mediaRoot, { recursive: true });
  const files = new Map();
  await Promise.all(
    listFiles().map(async (file) => {
      const source = path.join(FOLDER, file.name);
      const objectKey = `mock-${file.name}`;
      const target = path.resolve(mediaRoot, objectKey);
      if (!existsSync(target))
        await link(source, target).catch(() => copyFile(source, target));
      const video = file.mimeType.startsWith("video/");
      const media = video ? await probeMedia(source) : null;
      if (video && !media) throw new Error(`Видеои шикаста: ${file.name}`);
      files.set(file.ref, {
        ...file,
        objectKey,
        byteSize: (await stat(source)).size,
        durationMs: media?.durationMs ?? null,
      });
    }),
  );
  return files;
}

// Агар корбар бо ин ҳисоб аллакай чат дошта бошад, паёмҳои намоишӣ ба ҳамон чат мераванд (ADR-0037).
async function joinChats(tx, rows) {
  const existing = await tx.conversation.findMany({
    where: { pairKey: { in: rows.conversation.map((row) => row.pairKey) } },
    select: { id: true, pairKey: true },
  });
  const idOf = new Map(existing.map((row) => [row.pairKey, row.id]));
  const target = new Map(
    rows.conversation.map((row) => [row.id, idOf.get(row.pairKey) ?? row.id]),
  );
  const move = (row) => ({
    ...row,
    conversationId: target.get(row.conversationId),
  });
  return {
    ...rows,
    conversation: rows.conversation.filter((row) => !idOf.has(row.pairKey)),
    conversationParticipant: rows.conversationParticipant.map(move),
    message: rows.message.map(move),
  };
}

export async function insertMock(db, rows) {
  const taken = await db.account.findMany({
    where: {
      username: { in: accounts.map((item) => item.username) },
      NOT: { id: mock },
    },
    select: { username: true },
  });
  if (taken.length)
    throw new Error(
      `Ин номҳо банданд: ${taken.map((row) => row.username).join(", ")}`,
    );
  return db.$transaction(
    async (tx) => {
      const added = {};
      const add = async (model, data) => {
        const { count } = await tx[model].createMany({
          data,
          skipDuplicates: true,
        });
        added[model] = count;
      };
      // Media.postId ба пост ишора мекунад, пас пост пеш аз файлҳо меояд.
      const { account, post, media, ...rest } = await joinChats(tx, rows);
      await add("account", account);
      await add("post", post);
      await add("media", media);
      // Калиди parentId: аввал шарҳҳои асосӣ, баъд ҷавобҳо.
      rest.comment = rest.comment.toSorted(
        (a, b) => Boolean(a.parentId) - Boolean(b.parentId),
      );
      for (const [model, data] of Object.entries(rest)) await add(model, data);
      // Stories 24 соат зиндаанд: такрори фармон онҳоро аз нав тоза мекунад.
      for (const story of rows.story)
        if (story.id.startsWith("mock_story_live_"))
          await tx.story.updateMany({
            where: { id: story.id },
            data: {
              publishedAt: story.publishedAt,
              expiresAt: story.expiresAt,
            },
          });
      return added;
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

// Танҳо сатрҳои mock_ ва он чи ба аккаунтҳои санҷишӣ тааллуқ дорад.
export async function clearMock(db, mediaRoot) {
  const [files, removed] = await db.$transaction(
    async (tx) => {
      const owned = await tx.media.findMany({
        where: { OR: [{ id: mock }, { ownerId: mock }] },
        select: { objectKey: true, displayKey: true, posterKey: true },
      });
      // Чати худи корбар бо ҳисоби намоишӣ низ меравад, вагарна он бе ҳамсуҳбат мемонад.
      await tx.conversation.deleteMany({
        where: {
          pairKey: { not: null },
          participants: { some: { accountId: mock } },
        },
      });
      const count = {};
      for (const model of [
        "notification",
        "conversation",
        "highlight",
        "story",
        "like",
        "follow",
        "comment",
        "collection",
        "post",
        "account",
        "media",
      ])
        count[model] = (
          await tx[model].deleteMany({ where: { id: mock } })
        ).count;
      await tx.searchHistory.deleteMany({ where: { targetKey: mock } });
      return [owned, count];
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
  for (const { objectKey, displayKey, posterKey } of files)
    for (const key of [objectKey, displayKey, posterKey])
      if (key) await rm(path.resolve(mediaRoot, key), { force: true });
  return removed;
}
