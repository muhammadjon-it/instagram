import { Prisma } from "@prisma/client";
import { notFound } from "../utils/errors.js";
import { bytesEntry, createZip, fileEntry } from "../utils/zip.js";
import { isVisible, visibleAccount } from "./accountState.js";
import { realEmail } from "./emailOwner.js";
import { createTickets } from "./tickets.js";

const PURPOSE = "EXPORT";
const PART_BYTES = 2_000_000_000;
const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
};
const fileName = ({ id, mimeType }) =>
  `media/${id}.${EXTENSIONS[mimeType] ?? "bin"}`;

// Танҳо маълумоти худи соҳиб (R-124). Аз дигарон танҳо номи ҳисобҳои намоён, на матни онҳо.
async function readData(db, accountId) {
  const own = { authorId: accountId };
  const name = { select: { username: true } };
  const files = { select: { id: true, mimeType: true } };
  const order = { orderBy: { createdAt: "asc" } };
  const account = await db.account.findUniqueOrThrow({
    where: { id: accountId },
    include: { profile: true, business: true },
  });
  const chosen = {
    where: { accountId },
    select: { postId: true, createdAt: true },
    ...order,
  };
  const listed = {
    where: { ownerId: accountId, target: visibleAccount },
    select: { createdAt: true, target: name },
    ...order,
  };
  const [
    favorites,
    notSuggested,
    hiddenWords,
    preferences,
    hiddenPosts,
    closeFriends,
    highlights,
    storyAnswers,
    followers,
    following,
    posts,
    stories,
    reels,
    likes,
    comments,
    reposts,
    saves,
    messages,
    note,
    drafts,
    taggedIn,
    scheduled,
    instants,
    groups,
    saved,
    lists,
    storyHidden,
    quickReplies,
  ] = await Promise.all([
    db.favorite.findMany(listed),
    db.suggestionBlock.findMany(listed),
    db.hiddenWord.findMany({ where: { ownerId: accountId }, ...order }),
    db.postPreference.findMany({
      ...chosen,
      select: { ...chosen.select, kind: true },
    }),
    db.hiddenPost.findMany(chosen),
    db.closeFriend.findMany({
      where: { ownerId: accountId, friend: visibleAccount },
      select: { createdAt: true, friend: name },
      ...order,
    }),
    db.highlight.findMany({
      where: { accountId },
      include: { items: { select: { storyId: true } } },
      ...order,
    }),
    db.storyAnswer.findMany({
      where: { accountId },
      select: {
        choice: true,
        value: true,
        text: true,
        createdAt: true,
        element: { select: { storyId: true, kind: true } },
      },
      ...order,
    }),
    db.follow.findMany({
      where: { followingId: accountId, follower: visibleAccount },
      select: { status: true, createdAt: true, follower: name },
      ...order,
    }),
    db.follow.findMany({
      where: { followerId: accountId, following: visibleAccount },
      select: { status: true, createdAt: true, following: name },
      ...order,
    }),
    db.post.findMany({
      where: { ...own, kind: "POST" },
      include: {
        media: files,
        topics: { select: { topic: true } },
        people: { select: { account: { select: { username: true } } } },
      },
      ...order,
    }),
    db.story.findMany({
      where: own,
      include: {
        media: files,
        elements: {
          include: {
            account: { select: { username: true, state: true, role: true } },
          },
        },
      },
      ...order,
    }),
    db.post.findMany({
      where: { ...own, kind: "REEL" },
      include: { media: files },
      ...order,
    }),
    db.like.findMany({
      where: { accountId },
      select: { postId: true, createdAt: true },
      ...order,
    }),
    db.comment.findMany({
      where: own,
      select: { postId: true, parentId: true, body: true, createdAt: true },
      ...order,
    }),
    db.repost.findMany({
      where: { accountId },
      select: { postId: true, note: true, createdAt: true },
      ...order,
    }),
    db.save.findMany({
      where: { accountId },
      select: {
        postId: true,
        createdAt: true,
        items: { select: { collection: { select: { name: true } } } },
      },
      ...order,
    }),
    db.message.findMany({
      where: {
        senderId: accountId,
        unsentAt: null,
        event: { equals: Prisma.DbNull },
      },
      include: { media: files },
      ...order,
    }),
    db.note.findUnique({
      where: { accountId },
      select: {
        body: true,
        audience: true,
        audioId: true,
        place: true,
        sticker: true,
        color: true,
        createdAt: true,
      },
    }),
    db.draft.findMany({
      where: { accountId },
      select: { kind: true, data: true, createdAt: true },
      ...order,
    }),
    db.postPerson.findMany({
      where: { accountId },
      select: { postId: true },
    }),
    db.scheduledMessage.findMany({ where: { senderId: accountId }, ...order }),
    db.instant.findMany({
      where: { accountId },
      include: { media: files },
      ...order,
    }),
    db.conversationParticipant.findMany({
      where: { accountId, leftSeq: null, conversation: { isGroup: true } },
      select: {
        joinedAt: true,
        conversationId: true,
        conversation: {
          select: { title: true, adminId: true, isChannel: true },
        },
      },
      orderBy: { joinedAt: "asc" },
    }),
    db.save.findMany({
      ...chosen,
      select: { ...chosen.select, note: true, remindAt: true },
    }),
    db.peopleList.findMany({
      where: { ownerId: accountId },
      include: {
        members: {
          where: { account: visibleAccount },
          select: { account: name },
        },
      },
      ...order,
    }),
    db.storyHidden.findMany({
      where: { ownerId: accountId, target: visibleAccount },
      select: { target: name },
    }),
    db.quickReply.findMany({
      where: { accountId },
      select: { shortcut: true, body: true },
      ...order,
    }),
  ]);
  const person = (key) => (row) => ({
    username: row[key].username,
    status: row.status,
    createdAt: row.createdAt,
  });
  const target = (row) => ({
    username: row.target.username,
    createdAt: row.createdAt,
  });
  const item = (row) => ({
    id: row.id,
    state: row.state,
    createdAt: row.createdAt,
    ...(row.caption !== undefined && { caption: row.caption }),
    ...(row.expiresAt && { expiresAt: row.expiresAt }),
    files: [row.media].flat().filter(Boolean).map(fileName),
  });
  return {
    account: {
      username: account.username,
      email: realEmail(account),
      emailVerified: account.emailVerified,
      phone: account.phone,
      birthDate: account.birthDate?.toISOString().slice(0, 10) ?? null,
      accountType: account.accountType,
      visibility: account.visibility,
      createdAt: account.createdAt,
    },
    business: account.business && {
      category: account.business.category,
      phone: account.business.phone,
      email: account.business.email,
      address: account.business.address,
    },
    profile: {
      displayName: account.profile?.displayName ?? null,
      bio: account.profile?.bio ?? null,
      links: account.profile?.links ?? [],
      language: account.profile?.language,
      theme: account.profile?.theme,
      timeZone: account.profile?.timeZone ?? null,
      avatar: account.profile?.avatarMediaId ?? null,
    },
    followers: followers.map(person("follower")),
    following: following.map(person("following")),
    posts: posts.map((row) => ({
      ...item(row),
      place: row.place,
      topics: row.topics.map(({ topic }) => topic),
      tagged: row.people.map(({ account }) => account.username),
    })),
    drafts,
    saved,
    quickReplies,
    taggedIn: taggedIn.map(({ postId }) => postId),
    lives: await db.live.findMany({
      where: { ownerId: accountId },
      orderBy: { startedAt: "asc" },
      select: {
        id: true,
        title: true,
        audience: true,
        startedAt: true,
        endedAt: true,
        hearts: true,
      },
    }),
    liveComments: await db.liveComment.findMany({
      where: own,
      ...order,
      select: { liveId: true, kind: true, body: true, createdAt: true },
    }),
    stories: stories.map((row) => ({
      ...item(row),
      audience: row.audience,
      postId: row.postId,
      elements: row.elements.map(({ kind, x, y, data, account }) => ({
        kind,
        x,
        y,
        ...data,
        ...(isVisible(account) && { username: account.username }),
      })),
    })),
    highlights: highlights.map(({ id, name, createdAt, items }) => ({
      id,
      name,
      createdAt,
      stories: items.map(({ storyId }) => storyId),
    })),
    closeFriends: closeFriends.map(({ friend, createdAt }) => ({
      username: friend.username,
      createdAt,
    })),
    favorites: favorites.map(target),
    lists: lists.map(({ name: title, members }) => ({
      name: title,
      members: members.map(({ account }) => account.username),
    })),
    storyHiddenFrom: storyHidden.map(({ target }) => target.username),
    contentPreferences: {
      posts: preferences,
      hiddenPosts,
      notSuggested: notSuggested.map(target),
      hiddenWords: hiddenWords.map(({ word }) => word),
      resetAt: account.tasteSince,
    },
    note,
    storyAnswers: storyAnswers.map(({ element, ...row }) => ({
      ...element,
      ...row,
    })),
    reels: reels.map(item),
    likes,
    comments: comments.map(({ body, ...row }) => ({ ...row, text: body })),
    reposts,
    saved: saves.map(({ items, ...row }) => ({
      ...row,
      collections: items.map(({ collection }) => collection.name),
    })),
    messages: messages.map((row) => ({
      conversationId: row.conversationId,
      createdAt: row.createdAt,
      text: row.body,
      poll: row.poll,
      event: row.plan,
      file: row.media && fileName(row.media),
    })),
    scheduledMessages: scheduled.map((row) => ({
      conversationId: row.conversationId,
      text: row.body,
      sendAt: row.sendAt,
      state: row.state,
    })),
    instants: instants.map((row) => ({
      createdAt: row.createdAt,
      caption: row.caption,
      audience: row.audience,
      file: fileName(row.media),
    })),
    groups: groups.map(({ conversationId, joinedAt, conversation }) => ({
      conversationId,
      title: conversation.title,
      admin: conversation.adminId === accountId,
      channel: conversation.isChannel,
      joinedAt,
    })),
  };
}

export function createExportService({
  db,
  storage,
  now,
  partBytes = PART_BYTES,
}) {
  const tickets = createTickets({ now });
  return {
    async start(accountId) {
      const files = await db.media.findMany({
        where: { ownerId: accountId, objectKey: { not: null } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true, byteSize: true },
      });
      // Сабтҳои эфир дар Media нестанд: ID-и онҳо бо «live:» навишта мешавад (015-AC32).
      const recordings = await db.liveRecording.findMany({
        where: { live: { ownerId: accountId }, state: "READY" },
        select: { liveId: true, size: true },
      });
      files.push(
        ...recordings.map((row) => ({
          id: `live:${row.liveId}`,
          byteSize: row.size,
        })),
      );
      const parts = [[]];
      let size = 0;
      for (const file of files) {
        if (size && size + Number(file.byteSize) > partBytes) {
          parts.push([]);
          size = 0;
        }
        parts.at(-1).push(file.id);
        size += Number(file.byteSize);
      }
      const ticket = await tickets.open(db, {
        purpose: PURPOSE,
        accountId,
        payload: { parts },
      });
      return { ticket, parts: parts.length };
    },

    // Архив дар диск нигоҳ дошта намешавад. data.json дар қисми аввал аст.
    async part(accountId, token, number) {
      const ticket = await tickets.require(db, PURPOSE, token, accountId);
      const { parts } = ticket.payload;
      const ids = /^[1-9]\d{0,5}$/.test(number) && parts[number - 1];
      if (!ids) throw notFound();
      const rows = await db.media.findMany({
        where: { id: { in: ids }, ownerId: accountId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      });
      const entries = [];
      if (Number(number) === 1)
        entries.push(
          bytesEntry(
            "data.json",
            JSON.stringify(await readData(db, accountId), null, 2),
          ),
        );
      const recordings = await db.liveRecording.findMany({
        where: {
          liveId: {
            in: ids
              .filter((id) => id.startsWith("live:"))
              .map((id) => id.slice(5)),
          },
          live: { ownerId: accountId },
          state: "READY",
        },
      });
      for (const row of [
        ...rows.map((one) => ({ ...one, name: fileName(one) })),
        ...recordings.map(({ liveId, fileKey }) => ({
          objectKey: fileKey,
          name: `live/${liveId}.${fileKey.split(".").at(-1)}`,
        })),
      ]) {
        const open = async () => (await storage.read(row.objectKey)).stream;
        try {
          entries.push(await fileEntry(row.name, open));
        } catch (error) {
          // Файли дар диск гумшуда набояд ҳамаи архивро боздорад.
          if (error.code !== "ENOENT") throw error;
        }
      }
      const { username } = await db.account.findUniqueOrThrow({
        where: { id: accountId },
      });
      const suffix = parts.length > 1 ? `-${number}` : "";
      return {
        ...createZip(entries, now()),
        name: `instagram-${username}${suffix}.zip`,
      };
    },
  };
}
