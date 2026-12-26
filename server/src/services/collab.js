import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { notify, withdraw } from "./notify.js";
import { notBlocked } from "./relations.js";

const MAX_COLLABORATORS = 5;

// Нашрҳои як профил: худи муаллиф ва ҳаммуаллифони розӣ (018-AC2).
// Пости ҳаммуаллифӣ танҳо ба касе меояд, ки онро аз рӯйи муаллифаш дида метавонад.
export const inProfile = (accountId, viewerId) => ({
  OR: [
    // Trial Reel дар профил танҳо ба худи муаллиф намоён аст (R-170).
    { authorId: accountId, ...(accountId !== viewerId && { trial: false }) },
    {
      AND: [
        { trial: false },
        { collaborators: { some: { accountId, status: "ACCEPTED" } } },
        viewablePosts(viewerId),
      ],
    },
    // Пости қайдшуда, ки соҳиби профил ба тӯри худ гузошт (R-156).
    {
      AND: [
        { trial: false },
        { people: { some: { accountId, approved: true, onGrid: true } } },
        viewablePosts(viewerId),
      ],
    },
  ],
});

// Даъват танҳо ба касе меравад, ки худи постро дида метавонад (R-016).
async function requireInvitable(tx, authorId, ids) {
  if (!ids.length) return;
  const { visibility } = await tx.account.findUniqueOrThrow({
    where: { id: authorId },
    select: { visibility: true },
  });
  const found = await tx.account.count({
    where: {
      AND: [
        { id: { in: ids } },
        notBlocked(authorId),
        visibility === "PUBLIC"
          ? {}
          : {
              following: {
                some: { followingId: authorId, status: "ACCEPTED" },
              },
            },
      ],
    },
  });
  if (found !== ids.length) throw appError(409, "COLLAB_UNAVAILABLE");
}

// Рӯйхати пурраи ҳаммуаллифон аз муаллиф: навҳо даъват мегиранд, номбарнашудаҳо мераванд.
export async function saveCollaborators(tx, post, input) {
  if (
    !Array.isArray(input) ||
    !input.every((id) => typeof id === "string") ||
    new Set(input).size !== input.length ||
    input.includes(post.authorId)
  )
    throw invalid("collaborators");
  if (input.length > MAX_COLLABORATORS) throw invalid("collaborators", "MAX");
  const now = (
    await tx.postCollaborator.findMany({ where: { postId: post.id } })
  ).map((row) => row.accountId);
  const gone = now.filter((id) => !input.includes(id));
  const fresh = input.filter((id) => !now.includes(id));
  await requireInvitable(tx, post.authorId, fresh);
  for (const accountId of gone) await drop(tx, post, accountId);
  await tx.postCollaborator.createMany({
    data: fresh.map((accountId) => ({ postId: post.id, accountId })),
    skipDuplicates: true,
  });
  if (post.state === "PUBLISHED") await notifyCollaborators(tx, post);
}

// Даъват танҳо баъди нашр хабар медиҳад: пеш аз он постро каси дигар намебинад.
export async function notifyCollaborators(tx, { id, authorId }) {
  const rows = await tx.postCollaborator.findMany({
    where: { postId: id, status: "PENDING" },
    select: { accountId: true },
  });
  if (rows.length)
    await notify(
      tx,
      rows.map((row) => row.accountId),
      { kind: "COLLAB_INVITE", actorId: authorId, postId: id },
    );
}

async function drop(tx, { id, authorId }, accountId) {
  await tx.postCollaborator.deleteMany({ where: { postId: id, accountId } });
  await withdraw(tx, {
    kind: "COLLAB_INVITE",
    actorId: authorId,
    recipientId: accountId,
    postId: id,
  });
  await withdraw(tx, {
    kind: "COLLAB_ACCEPTED",
    actorId: accountId,
    recipientId: authorId,
    postId: id,
  });
}

// Ҷавоби худи даъватшуда: қабул, рад ё баромадан.
export async function answerCollab(db, accountId, postId, accept) {
  return withTransaction(db, async (tx) => {
    const post = await tx.post.findFirst({
      where: {
        AND: [
          { id: postId, collaborators: { some: { accountId } } },
          { state: "PUBLISHED" },
          viewablePosts(accountId),
        ],
      },
    });
    if (!post) throw forbidden();
    if (!accept) await drop(tx, post, accountId);
    else {
      const { count } = await tx.postCollaborator.updateMany({
        where: { postId, accountId, status: "PENDING" },
        data: { status: "ACCEPTED" },
      });
      if (count)
        await notify(tx, post.authorId, {
          kind: "COLLAB_ACCEPTED",
          actorId: accountId,
          postId,
        });
    }
    return { id: postId, status: accept ? "ACCEPTED" : null };
  });
}

// Block: ҳеҷ кадом дар маводи муштараки дигаре намемонад (018-AC4, 018-AC21).
export async function dropShared(tx, one, other) {
  for (const [ownerId, accountId] of [
    [one, other],
    [other, one],
  ]) {
    await tx.postCollaborator.deleteMany({
      where: { accountId, post: { authorId: ownerId } },
    });
    await tx.collectionMember.deleteMany({
      where: { accountId, collection: { accountId: ownerId } },
    });
  }
}
