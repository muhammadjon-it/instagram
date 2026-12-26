import { notBlocked } from "./relations.js";
import { taggable } from "./tagPolicy.js";

// Ҳамон қоидаи client (features/posts/captionText.ts): чӣ дар матн пайванд аст, ҳамон ба ҳисоб меравад.
const LINK =
  /(?<![\p{L}\p{N}_&/.])(?:@([a-z0-9._]*[a-z0-9_])|#([\p{L}\p{N}\p{M}_]+))/giu;
// Матни аз ин дарозтар ҳештег ҳисоб намешавад: индекси база ҳад дорад.
export const MAX_TAG = 100;
export const toTag = (text) => text.normalize("NFC").toLowerCase();

const find = (text, group) => [
  ...new Set(
    [...(text ?? "").matchAll(LINK)].map((m) => m[group]).filter(Boolean),
  ),
];
export const mentionsIn = (text) => [
  ...new Set(find(text, 1).map((name) => name.toLowerCase())),
];
export const tagsIn = (text) => [
  ...new Set(
    find(text, 2)
      .map(toTag)
      .filter((tag) => tag.length <= MAX_TAG),
  ),
];

export async function saveTags(tx, postId, caption) {
  await tx.postTag.deleteMany({ where: { postId } });
  await tx.postTag.createMany({
    data: tagsIn(caption).map((tag) => ({ postId, tag })),
  });
}

// ID-и одамони номбаршуда, ки пости authorId-ро дида метавонанд (007-AC5).
export async function mentionedPeople(tx, names, authorId, actorId) {
  if (!names.length) return [];
  const { visibility } = await tx.account.findUniqueOrThrow({
    where: { id: authorId },
    select: { visibility: true },
  });
  const rows = await tx.account.findMany({
    where: {
      username: { in: names },
      AND: [
        notBlocked(authorId),
        notBlocked(actorId),
        taggable(actorId),
        visibility === "PUBLIC"
          ? {}
          : {
              OR: [
                { id: authorId },
                {
                  following: {
                    some: { followingId: authorId, status: "ACCEPTED" },
                  },
                },
              ],
            },
      ],
    },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}
