// Сатрҳои базаро месозад. Тасодуф аз матни калид меояд: такрори фармон ҳамон сатрҳоро медиҳад.
import crypto from "node:crypto";
import { mentionsIn, tagsIn } from "../../server/src/services/captionLinks.js";
import { pairKey } from "../../server/src/services/pairKey.js";
import { accounts, owner, testLogins } from "./accounts.mjs";
import { parsePost } from "./files.mjs";
import { chats, collections, comments, repostNotes } from "./texts.mjs";

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const THANKS = {
  tg: "Рахмати калон! ❤️",
  ru: "Спасибо большое! ❤️",
  en: "Thank you so much! ❤️",
};
// Мавзӯи ҳисоб → мавзӯи маводаш, то филтрҳои Explore холӣ набошанд (R-067).
const TOPICS = {
  animals: "ANIMALS",
  books: "EDUCATION",
  cars: "CARS",
  code: "TECHNOLOGY",
  coffee: "FOOD",
  craft: "ART",
  flowers: "NATURE",
  food: "FOOD",
  mountains: "TRAVEL",
  nature: "NATURE",
  photo: "PHOTOGRAPHY",
  sea: "NATURE",
  sky: "PHOTOGRAPHY",
  sport: "SPORTS",
  travel: "TRAVEL",
};
// ID дар cursor-и саҳифабандӣ меравад: танҳо \w ва то 100 аломат (services/cursor.js).
const slug = (username) => username.replaceAll(".", "_");
const shortId = (text) =>
  crypto.createHash("sha256").update(text).digest("hex").slice(0, 24);

// Адади 0–1 аз матн (FNV-1a бо омехтани иловагӣ).
export function random(key) {
  let hash = 2166136261;
  for (const char of key)
    hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}
const shuffle = (list, key) =>
  list
    .map((item, index) => [random(`${key}:${index}`), item])
    .sort((a, b) => a[0] - b[0])
    .map(([, item]) => item);

// files: ref → { objectKey, byteSize, width, height, mimeType, durationMs }
// me: { id, posts: [{ id, publishedAt }] } ё null, агар чунин аккаунт дар ин база набошад.
export function buildMock({ now, passwordHash, files, me, origin }) {
  const rows = {
    account: [],
    media: [],
    profile: [],
    follow: [],
    followEvent: [],
    post: [],
    postTag: [],
    postTopic: [],
    like: [],
    comment: [],
    commentLike: [],
    save: [],
    collection: [],
    collectionItem: [],
    repost: [],
    story: [],
    storyView: [],
    highlight: [],
    highlightItem: [],
    conversation: [],
    conversationParticipant: [],
    message: [],
    notification: [],
  };
  const ago = (ms) => new Date(now.getTime() - ms);
  // Лаҳзае байни from ва ҳозир, наздиктар ба from.
  const after = (from, key, limit = 5 * DAY) =>
    new Date(
      from.getTime() +
        Math.min(now - from, limit) * (0.02 + 0.96 * random(key) ** 2),
    );
  const idOf = (username) => `mock_acc_${slug(username)}`;
  const byId = new Map(accounts.map((item) => [idOf(item.username), item]));
  const ids = [...byId.keys()];
  const byName = new Map(accounts.map((item) => [item.username, item]));

  const addMedia = (ref, ownerId, kind, createdAt, extra) => {
    const { objectKey, byteSize, width, height, mimeType, durationMs } =
      files.get(ref);
    const id = `mock_media_${ref}`;
    rows.media.push({
      id,
      ownerId,
      kind,
      objectKey,
      byteSize,
      width,
      height,
      mimeType,
      durationMs: durationMs ?? null,
      state: "PUBLISHED",
      createdAt,
      ...extra,
    });
    return id;
  };
  // Огоҳинома мисли services/notify.js: ба худ намеравад, кӯҳнаҳо хондашудаанд.
  const notify = (kind, recipientId, actorId, createdAt, target = {}) => {
    if (recipientId === actorId) return;
    const targetKey = target.commentId ?? target.postId ?? target.storyId ?? "";
    rows.notification.push({
      id: `mock_ntf_${shortId(`${kind} ${recipientId} ${actorId} ${targetKey}`)}`,
      recipientId,
      actorId,
      kind,
      targetKey,
      createdAt,
      readAt: now - createdAt > 2 * DAY ? after(createdAt, "read", DAY) : null,
      ...target,
    });
  };

  accounts.forEach((item, index) => {
    const id = idOf(item.username);
    const createdAt = ago((380 + index * 9) * DAY);
    rows.account.push({
      id,
      username: item.username,
      email: `${item.username}@mock.example.test`,
      passwordHash,
      visibility: item.private ? "PRIVATE" : "PUBLIC",
      birthDate: new Date(Date.UTC(1988 + (index % 16), index % 12, 1 + index)),
      createdAt,
    });
    rows.profile.push({
      id: `mock_prof_${slug(item.username)}`,
      accountId: id,
      displayName: item.name,
      bio: item.bio,
      links: item.links,
      language: item.language,
      avatarMediaId: item.avatar
        ? addMedia(item.avatar, id, "avatar", createdAt)
        : null,
    });
  });

  // Обунаҳо. follows: "кӣ>киро" танҳо барои қабулшудаҳо.
  const follows = new Set();
  const follow = (from, to, status, createdAt) => {
    rows.follow.push({
      id: `mock_flw_${from}_${to}`,
      followerId: from,
      followingId: to,
      status,
      createdAt,
    });
    if (status === "ACCEPTED") {
      follows.add(`${from}>${to}`);
      rows.followEvent.push({
        id: `mock_fle_${from}_${to}`,
        followerId: from,
        followingId: to,
        gained: true,
        createdAt,
      });
    }
    const kinds =
      status === "PENDING"
        ? ["FOLLOW_REQUEST"]
        : byId.get(to)?.private
          ? []
          : ["FOLLOW"];
    for (const kind of kinds) notify(kind, to, from, createdAt);
    if (status === "ACCEPTED" && byId.get(to)?.private)
      notify("FOLLOW_ACCEPTED", from, to, createdAt);
  };
  for (const from of ids)
    for (const to of ids) {
      if (from === to) continue;
      const key = `follow:${from}:${to}`;
      const chance = testLogins.includes(byId.get(from).username)
        ? 0.75
        : byId.get(from).username === "new_komil"
          ? 0.25
          : 0.45;
      const value = random(key);
      const date = ago(random(`${key}:date`) ** 2 * 360 * DAY + 20 * MINUTE);
      if (value < chance) follow(from, to, "ACCEPTED", date);
      else if (byId.get(to).private && value < chance + 0.2)
        follow(from, to, "PENDING", ago(random(`${key}:ask`) * 4 * DAY));
    }
  const canSee = (viewerId, ownerId) =>
    viewerId === ownerId ||
    !byId.get(ownerId)?.private ||
    follows.has(`${viewerId}>${ownerId}`);

  const like = (postId, authorId, accountId, publishedAt) => {
    const createdAt = after(publishedAt, `like:${postId}:${accountId}`);
    rows.like.push({
      id: `mock_like_${shortId(`${postId} ${accountId}`)}`,
      postId,
      accountId,
      createdAt,
    });
    notify("LIKE", authorId, accountId, createdAt, { postId });
  };

  const used = new Map();
  const said = new Set();
  // Матне, ки ин кас ҳанӯз нагуфтааст ва дар лоиҳа аз ҳама кам вомехӯрад.
  const pickText = (theme, accountId, taken, key) => {
    const [text] = shuffle(comments[theme][byId.get(accountId).language], key)
      .filter((item) => !taken.has(item) && !said.has(`${accountId}:${item}`))
      .sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0));
    if (!text) return null;
    taken.add(text);
    said.add(`${accountId}:${text}`);
    used.set(text, (used.get(text) ?? 0) + 1);
    return text.split(" => ");
  };

  const addTopic = (postId, theme) => {
    const topic = TOPICS[theme];
    if (topic) rows.postTopic.push({ postId, topic });
  };
  const addComments = (post, theme) => {
    const people = shuffle(
      ids.filter((id) => id !== post.authorId && canSee(id, post.authorId)),
      `people:${post.id}`,
    );
    const total = Math.floor(random(`comments:${post.id}`) ** 1.2 * 16);
    const taken = new Set();
    let count = 0;
    const add = (authorId, body, createdAt, parent) => {
      const id = `mock_cmt_${post.id.slice(10)}_${count}`;
      count += 1;
      rows.comment.push({
        id,
        postId: post.id,
        authorId,
        body,
        createdAt,
        parentId: parent?.id ?? null,
      });
      notify(
        parent ? "REPLY" : "COMMENT",
        parent?.authorId ?? post.authorId,
        authorId,
        createdAt,
        { postId: post.id, commentId: id },
      );
      for (const fan of ids) {
        const key = `clike:${id}:${fan}`;
        if (fan === authorId || !canSee(fan, post.authorId)) continue;
        if (random(key) > 0.07) continue;
        const likedAt = after(createdAt, `${key}:date`, 2 * DAY);
        rows.commentLike.push({
          commentId: id,
          accountId: fan,
          createdAt: likedAt,
        });
        notify("COMMENT_LIKE", authorId, fan, likedAt, {
          postId: post.id,
          commentId: id,
        });
      }
      return { id, authorId, createdAt };
    };
    for (const person of people) {
      if (count >= total) break;
      const text = pickText(theme, person, taken, `text:${post.id}:${person}`);
      if (!text) continue;
      const key = `cmt:${post.id}:${person}`;
      const parent = add(person, text[0], after(post.publishedAt, key));
      const reply =
        text[1] ??
        (random(`thanks:${key}`) < 0.15
          ? THANKS[byId.get(person).language]
          : null);
      if (reply && count < total)
        add(
          post.authorId,
          reply,
          after(parent.createdAt, `reply:${key}`, DAY),
          parent,
        );
    }
    return add;
  };

  const tagTotals = {};
  for (const [order, item] of accounts.entries()) {
    const authorId = idOf(item.username);
    item.posts.forEach((text, index) => {
      const { refs, caption } = parsePost(text);
      const id = `mock_post_${slug(item.username)}_${index}`;
      const place = (index + random(`age:${id}`)) / item.posts.length;
      // Аввалин пости аккаунти аввал 5 дақиқа пеш, охиринҳо то як сол пеш.
      const publishedAt =
        order === 0 && index === 0
          ? ago(5 * MINUTE)
          : ago(12 * MINUTE + place ** 2.2 * 364 * DAY);
      const first = files.get(refs[0]);
      const post = { id, authorId, publishedAt };
      rows.post.push({
        id,
        authorId,
        caption,
        state: "PUBLISHED",
        createdAt: publishedAt,
        publishedAt,
        aspect: Math.min(1.91, Math.max(0.8, first.width / first.height)),
      });
      refs.forEach((ref, position) =>
        addMedia(
          ref,
          authorId,
          ref.startsWith("v") ? "post-video" : "post-image",
          publishedAt,
          { postId: id, position },
        ),
      );
      addTopic(id, item.theme);
      for (const tag of tagsIn(caption)) {
        rows.postTag.push({ postId: id, tag });
        tagTotals[tag] = (tagTotals[tag] ?? 0) + 1;
      }
      for (const name of mentionsIn(caption))
        if (byName.has(name) && canSee(idOf(name), authorId))
          notify("MENTION", idOf(name), authorId, publishedAt, { postId: id });

      const popularity = 0.2 + 0.7 * random(`popular:${id}`);
      for (const fan of ids) {
        if (fan === authorId || !canSee(fan, authorId)) continue;
        if (random(`like?${id}:${fan}`) < popularity)
          like(id, authorId, fan, publishedAt);
        if (random(`save?${id}:${fan}`) < 0.07)
          rows.save.push({
            accountId: fan,
            postId: id,
            createdAt: after(publishedAt, `save:${id}:${fan}`),
          });
        // Пости аккаунти пӯшидаро бознашр кардан мумкин нест.
        if (!item.private && random(`repost?${id}:${fan}`) < 0.03) {
          const createdAt = after(publishedAt, `repost:${id}:${fan}`);
          rows.repost.push({
            accountId: fan,
            postId: id,
            note: repostNotes[
              Math.floor(random(`note:${id}:${fan}`) * repostNotes.length)
            ],
            createdAt,
          });
          notify("REPOST", authorId, fan, createdAt, { postId: id });
        }
      }
      const add = addComments(post, item.theme);
      // Муҳаммадҷонро дар ду пост қайд мекунанд: огоҳиномаи MENTION.
      if (me && index === 1 && item.username === "rustam_pamir") {
        const createdAt = ago(50 * MINUTE);
        const comment = add(
          idOf("mehrona.safar"),
          `@${owner.username}, ин ҷоро бин! 😍`,
          createdAt,
        );
        notify("MENTION", me.id, idOf("mehrona.safar"), createdAt, {
          postId: id,
          commentId: comment.id,
        });
      }
      if (me && index === 1 && item.username === "maks_dev") {
        const createdAt = ago(3 * DAY);
        const comment = add(
          idOf("dilshod.codes"),
          `@${owner.username}, ин ба ту ҳам шинос аст? 😂`,
          createdAt,
        );
        notify("MENTION", me.id, idOf("dilshod.codes"), createdAt, {
          postId: id,
          commentId: comment.id,
        });
      }
    });
    item.reels.forEach((ref, index) => {
      const id = `mock_reel_${slug(item.username)}_${index}`;
      const publishedAt = ago((1 + random(id) * 110) * DAY);
      rows.post.push({
        id,
        authorId,
        kind: "REEL",
        inFeed: false,
        state: "PUBLISHED",
        createdAt: publishedAt,
        publishedAt,
      });
      addTopic(id, item.theme);
      addMedia(ref, authorId, "reel", publishedAt, { postId: id, position: 0 });
    });
    item.stories.forEach((ref, index) => {
      const id = `mock_story_live_${slug(item.username)}_${index}`;
      const hours = 19 * (1 - (index + random(id)) / item.stories.length) + 0.3;
      const publishedAt = ago(hours * 60 * MINUTE);
      rows.story.push({
        id,
        authorId,
        mediaId: addMedia(ref, authorId, "story", publishedAt),
        state: "PUBLISHED",
        createdAt: publishedAt,
        publishedAt,
        expiresAt: new Date(publishedAt.getTime() + DAY),
      });
      for (const viewer of ids) {
        if (!follows.has(`${viewer}>${authorId}`)) continue;
        // Як қисми одамон ҳама Stories-и ин аккаунтро дидаанд, дигарон ҳеҷ кадомашро.
        if (random(`seen:${viewer}:${authorId}`) > 0.5) continue;
        const createdAt = after(publishedAt, `view:${id}:${viewer}`, DAY);
        const liked = random(`slike:${id}:${viewer}`) < 0.25;
        rows.storyView.push({
          storyId: id,
          accountId: viewer,
          createdAt,
          likedAt: liked ? createdAt : null,
        });
        if (liked)
          notify("STORY_LIKE", authorId, viewer, createdAt, { storyId: id });
      }
    });
  }

  // Маҷмӯаи захирашудаҳо барои се аккаунти санҷишӣ.
  testLogins.forEach((username, index) => {
    const accountId = idOf(username);
    const id = `mock_col_${slug(username)}`;
    rows.collection.push({ id, accountId, name: collections[index] });
    rows.save
      .filter((row) => row.accountId === accountId)
      .slice(0, 6)
      .forEach(({ postId }) =>
        rows.collectionItem.push({ collectionId: id, accountId, postId }),
      );
  });

  if (me) {
    ids.forEach((id, index) => {
      if (random(`fan:${id}`) > 0.75) return;
      follow(id, me.id, "ACCEPTED", ago((8 + index * 97) * MINUTE));
      for (const post of me.posts)
        if (random(`mine:${post.id}:${id}`) < 0.8)
          like(post.id, me.id, id, post.publishedAt);
    });

    const archive = (ref, days) => {
      const id = `mock_story_old_${ref}`;
      const publishedAt = ago(days * DAY);
      rows.story.push({
        id,
        authorId: me.id,
        mediaId: addMedia(ref, me.id, "story", publishedAt),
        state: "PUBLISHED",
        createdAt: publishedAt,
        publishedAt,
        expiresAt: new Date(publishedAt.getTime() + DAY),
      });
      return id;
    };
    owner.highlights.forEach(([name, refs], index) => {
      const storyIds = refs.map((ref, i) => archive(ref, 6 + index * 19 + i));
      const highlightId = `mock_hl_${index}`;
      rows.highlight.push({
        id: highlightId,
        accountId: me.id,
        name,
        coverStoryId: storyIds[0],
        createdAt: ago((5 + index * 19) * DAY),
      });
      for (const storyId of storyIds)
        rows.highlightItem.push({ highlightId, storyId });
    });
    owner.archive.forEach((ref, index) => archive(ref, 2 + index));

    for (const [username, minutes, lines] of chats) {
      const other = idOf(username);
      const conversationId = `mock_chat_${slug(username)}`;
      const start = minutes + lines.length * 4;
      rows.conversation.push({
        id: conversationId,
        pairKey: pairKey(me.id, other),
        createdAt: ago((start + 1) * MINUTE),
      });
      for (const accountId of [me.id, other])
        rows.conversationParticipant.push({ conversationId, accountId });
      lines.forEach((line, index) => {
        const senderId = line.startsWith("<") ? other : me.id;
        const text = line.slice(2);
        const createdAt = ago((start - index * 4 - 4) * MINUTE);
        const [, photo] = /^photo:(.+)$/.exec(text) ?? [];
        const [, post] = /^post:(\d+)$/.exec(text) ?? [];
        rows.message.push({
          id: `mock_msg_${slug(username)}_${index}`,
          conversationId,
          senderId,
          clientMessageId: `mock_${username}_${index}`,
          // Навъи «пости фиристодашуда» дар база нест (009): ҳоло пайванди пост меравад.
          body: photo
            ? null
            : post
              ? `${origin}/p/mock_post_${slug(username)}_${post}`
              : text,
          mediaId: photo
            ? addMedia(photo, senderId, "message-image", createdAt)
            : null,
          createdAt,
        });
      });
    }
  }
  return rows;
}
