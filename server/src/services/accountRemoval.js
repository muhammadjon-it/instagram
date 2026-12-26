import { lockAccount } from "./accountState.js";
import { dropFollows } from "./followLog.js";
import { leaveAllGroups } from "./group.js";
import { removeOldInstants } from "./instant.js";
import { createLiveRecordings } from "./liveRecording.js";
import { deletePosts, keysOf, mediaKeys, postFiles } from "./postFiles.js";
import { removeLostRemixes } from "./remixSweep.js";
import { createThrottle } from "./throttle.js";

const HOUR = 60 * 60_000;

// Ҳазфи ниҳоӣ баъди 30 рӯз (R-125, ADR-0035). Сатри ҳисоб холӣ мемонад, то паёмҳои ӯ дар чати дигарон боқӣ бошанд.
export function createAccountRemoval({
  db,
  storage,
  now,
  logger,
  everyMs = HOUR,
}) {
  const throttle = createThrottle({ db, now });
  let timer;
  let running = Promise.resolve();

  // Файли паём мемонад, ҳама файлҳои дигар нест мешаванд.
  const files = (client, ownerId) =>
    client.media.findMany({
      where: { ownerId, messages: { none: {} } },
      select: mediaKeys,
    });
  const removeFiles = async (keys) => {
    for (const key of keys) await storage.remove(key);
  };

  async function remove(id) {
    // Файлҳо пеш аз сатрҳо: агар сервер дар миёна хомӯш шавад, такрор онҳоро меёбад.
    // Ин бехатар аст, чунки баъди deleteAt ҳисобро барқарор кардан мумкин нест.
    // Remix-ҳои дигарон аз Reel-ҳои ӯ низ мераванд (R-085).
    await removeFiles(
      keysOf([
        ...(await files(db, id)),
        ...(await postFiles(db, { authorId: id })),
      ]),
    );
    await createLiveRecordings({ db, storage, now, logger }).removeAll(id);
    const left = await db.$transaction(async (tx) => {
      const row = await lockAccount(tx, id);
      if (row?.state !== "DELETING" || row.deleteAt > now()) return [];
      const media = await files(tx, id);
      const accountId = id;
      const keys = await deletePosts(tx, { authorId: id });
      await tx.story.deleteMany({ where: { authorId: id } });
      await tx.highlight.deleteMany({ where: { accountId } });
      await tx.storyView.deleteMany({ where: { accountId } });
      await tx.storyAnswer.deleteMany({ where: { accountId } });
      await tx.storyReminder.deleteMany({ where: { accountId } });
      await tx.storyElement.deleteMany({ where: { accountId } });
      await tx.live.deleteMany({ where: { ownerId: id } });
      await tx.liveComment.deleteMany({ where: { authorId: id } });
      await tx.liveViewer.deleteMany({ where: { accountId } });
      await tx.liveGuest.deleteMany({ where: { accountId } });
      await tx.closeFriend.deleteMany({
        where: { OR: [{ ownerId: id }, { friendId: id }] },
      });
      await tx.favorite.deleteMany({
        where: { OR: [{ ownerId: id }, { targetId: id }] },
      });
      await tx.hiddenWord.deleteMany({ where: { ownerId: id } });
      await tx.note.deleteMany({ where: { accountId } });
      await tx.scheduledMessage.deleteMany({ where: { senderId: id } });
      await tx.instantRecipient.deleteMany({ where: { accountId } });
      await leaveAllGroups(tx, id);
      await tx.like.deleteMany({ where: { accountId } });
      // Ҷавобҳои дигарон зери шарҳи ӯ низ мераванд, мисли ҳазфи худи шарҳ (006).
      await tx.commentLike.deleteMany({ where: { accountId } });
      await tx.comment.deleteMany({ where: { authorId: id } });
      await tx.repost.deleteMany({ where: { accountId } });
      await tx.collection.deleteMany({ where: { accountId } });
      await tx.save.deleteMany({ where: { accountId } });
      await tx.report.deleteMany({ where: { reporterId: id } });
      await tx.media.deleteMany({
        where: { id: { in: media.map((m) => m.id) } },
      });
      // Барои дигарон ин қатъи обуна аст, омори худи ӯ пурра меравад.
      await dropFollows(tx, { OR: [{ followerId: id }, { followingId: id }] });
      await tx.followEvent.deleteMany({ where: { followingId: id } });
      await tx.profileView.deleteMany({
        where: { OR: [{ profileId: id }, { viewerId: id }] },
      });
      await tx.suggestionBlock.deleteMany({
        where: { OR: [{ ownerId: id }, { targetId: id }] },
      });
      await tx.restriction.deleteMany({
        where: { OR: [{ ownerId: id }, { targetId: id }] },
      });
      await tx.notification.deleteMany({
        where: { OR: [{ recipientId: id }, { actorId: id }] },
      });
      await tx.searchHistory.deleteMany({
        where: { OR: [{ accountId }, { kind: "ACCOUNT", targetKey: id }] },
      });
      for (const model of [
        "session",
        "authTicket",
        "twoFactor",
        "backupCode",
        "problemReport",
        "postView",
        "storyOpen",
        "postShare",
        "draft",
        "postPerson",
        "business",
        "postPreference",
        "hiddenPost",
        "shareMark",
        "savedAudio",
        "idempotencyRecord",
        "profile",
      ])
        await tx[model].deleteMany({ where: { accountId } });
      await tx.emailChallenge.deleteMany({
        where: { email: { in: [row.email, row.username, row.phone ?? ""] } },
      });
      await throttle.clear(
        [
          row.username,
          row.email,
          `2fa:${id}`,
          `recovery:${id}`,
          `confirm:${id}`,
          ...(row.phone ? [row.phone, `recovery:${row.phone}`] : []),
        ],
        tx,
      );
      // Номи корбар, почта ва телефон озод мешаванд.
      await tx.account.update({
        where: { id },
        data: {
          username: `deleted_${id}`.toLowerCase(),
          email: `deleted_${id}@invalid`.toLowerCase(),
          phone: null,
          passwordHash: "",
          birthDate: null,
          accountType: "PERSONAL",
          visibility: "PRIVATE",
          state: "DELETED",
          deleteAt: null,
        },
      });
      return [...keys, ...keysOf(media)];
    });
    await removeFiles(left);
  }

  async function sweep() {
    await removeFiles(await removeLostRemixes(db, now()));
    await removeFiles(await removeOldInstants(db, now()));
    const expired = { where: { expiresAt: { lte: now() } } };
    await db.authTicket.deleteMany(expired);
    await db.note.deleteMany(expired);
    const rows = await db.account.findMany({
      where: { state: "DELETING", deleteAt: { lte: now() } },
      select: { id: true },
    });
    for (const { id } of rows)
      await remove(id).catch((error) =>
        // Соати баъдӣ аз нав кӯшиш мешавад.
        logger.error("account.removal_failed", {
          errorName: error.name,
          errorCode: error.code,
        }),
      );
  }
  const run = () => {
    running = sweep().catch((error) =>
      logger.error("account.sweep_failed", {
        errorName: error.name,
        errorCode: error.code,
      }),
    );
    return running;
  };

  return {
    sweep: run,
    start() {
      run();
      timer = setInterval(run, everyMs);
      timer.unref();
    },
    close() {
      clearInterval(timer);
      return running;
    },
  };
}
