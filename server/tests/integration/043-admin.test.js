import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { verifyPassword } from "../../src/services/password.js";
import { testDatabaseUrl } from "../helpers/env.js";
import { DAY, startStories } from "../helpers/stories.js";

let w;
before(async () => {
  w = await startStories();
});
after(() => w?.s.close());

// Admin, муаллиф ва ду шикояткунанда.
async function world() {
  const [admin, author, one, two] = await w.people(
    "boss",
    "author",
    "one",
    "two",
  );
  await w.account(admin, { role: "ADMIN" });
  return { admin, author, one, two };
}
const report = (user, targetId, reason = "SPAM", kind = "POST") =>
  w.ok(user, "POST", "/reports", { kind, targetId, reason });
const list = async (admin, query = "") =>
  (await w.ok(admin, "GET", `/admin/reports${query}`)).reports;
const find = async (admin, id, query) =>
  (await list(admin, query)).find((row) => row.targetId === id);
const path = (id, kind = "POST") => `/admin/reports/${kind}/${id}`;
const decide = (admin, id, body, kind) =>
  w.ok(admin, "POST", path(id, kind), body);
const notes = async (user) =>
  (await w.ok(user, "GET", "/notifications?filter=all")).notifications;

test("[043-AC1] only an active admin reaches the admin API", async () => {
  const { admin, author, one } = await world();
  const post = await w.post(author);
  await report(one, post.id);
  for (const [method, url] of [
    ["GET", "/admin/stats"],
    ["GET", "/admin/reports"],
    ["GET", path(post.id)],
    ["POST", path(post.id)],
    ["GET", "/admin/users"],
    ["POST", `/admin/users/${one}/ban`],
    ["POST", `/admin/users/${one}/unban`],
    ["GET", "/admin/actions"],
    ["GET", "/admin/media/x"],
  ])
    assert.equal(
      await w.status(author, method, url, method === "POST" ? {} : undefined),
      403,
      url,
    );
  assert.equal(await w.status(admin, "GET", "/admin/stats"), 200);
  // Нақш бекор шуд: дархости навбатӣ аллакай баста аст.
  await w.account(admin, { role: "USER" });
  assert.equal(await w.status(admin, "GET", "/admin/stats"), 403);
});

test("[043-AC1] the own account shows the role, a stranger does not see it", async () => {
  const { admin, one } = await world();
  assert.equal((await w.ok(admin, "GET", "/auth/me")).account.role, "ADMIN");
  assert.equal(await w.status(one, "GET", `/accounts/${admin}`), 404);
});

test("[043-AC3] reports of one post are one row, the most reported is first", async () => {
  const { admin, author, one, two } = await world();
  const [few, many] = [await w.post(author), await w.post(author)];
  await report(one, many.id, "HATE");
  await report(two, many.id, "SPAM");
  await report(two, few.id);
  const rows = (await list(admin)).filter((row) => row.author?.id === author);
  assert.deepEqual(
    rows.map((row) => [row.targetId, row.count]),
    [
      [many.id, 2],
      [few.id, 1],
    ],
  );
  assert.deepEqual(rows[0].reasons, { HATE: 1, SPAM: 1 });
});

test("[043-AC4] the admin sees a private post with its file, others do not", async () => {
  const { admin, author, one } = await world();
  await w.follow(one, author);
  await w.account(author, { visibility: "PRIVATE" });
  const post = await w.post(author);
  const media = await w.media(author, { kind: "post-image", postId: post.id });
  const file = `/admin/media/${media.id}`;
  // То шикоят нест, admin файли бегонаро намекушояд.
  assert.equal(await w.status(admin, "GET", file), 404);
  await report(one, post.id);
  const { content } = await w.ok(admin, "GET", path(post.id));
  assert.equal(content.text, "матни пост");
  assert.equal(content.media[0].url, `/api${file}`);
  const open = await fetch(`${w.s.base}/api${file}`, {
    headers: { "x-test-user": admin },
  });
  assert.equal(open.status, 200);
  await open.arrayBuffer();
  assert.equal(await w.status(admin, "GET", `/media/${media.id}`), 403);
});

test("[043-AC5] only the reported message is shown, the reporter is never named", async () => {
  const { admin, author, one } = await world();
  await w.follow(one, author);
  await w.follow(author, one);
  const { id: conversationId } = await w.ok(author, "POST", "/conversations", {
    accountId: one,
  });
  const send = (body) =>
    w.ok(author, "POST", "/messages", {
      conversationId,
      clientMessageId: crypto.randomUUID(),
      body,
    });
  await send("сирри мо");
  const bad = await send("таҳдид");
  await report(one, bad.id, "HATE", "MESSAGE");
  const answer = await w.ok(admin, "GET", path(bad.id, "MESSAGE"));
  assert.equal(answer.content.text, "таҳдид");
  assert.equal(answer.content.author.id, author);
  assert.ok(!JSON.stringify(answer).includes("сирри мо"));
  assert.ok(!JSON.stringify(answer).includes(one));
  // 043-AC9: паём барои ҳарду меравад ва барнамегардад.
  await decide(admin, bad.id, { action: "HIDE", reason: "HATE" }, "MESSAGE");
  const row = await w.db.message.findUnique({ where: { id: bad.id } });
  assert.equal(row.body, null);
  assert.ok(row.unsentAt);
  assert.equal(
    await w.status(admin, "POST", path(bad.id, "MESSAGE"), {
      action: "RESTORE",
    }),
    400,
  );
});

test("[043-AC6] filters by type, reason and status", async () => {
  const { admin, author, one } = await world();
  const post = await w.post(author);
  const reel = await w.post(author, { kind: "REEL" });
  await report(one, post.id, "SPAM");
  await report(one, reel.id, "VIOLENCE");
  assert.ok(await find(admin, post.id, "?type=POST"));
  assert.equal(await find(admin, reel.id, "?type=POST"), undefined);
  assert.equal((await find(admin, reel.id, "?type=REEL")).type, "REEL");
  assert.equal(await find(admin, post.id, "?type=REEL"), undefined);
  assert.ok(await find(admin, reel.id, "?reason=VIOLENCE"));
  assert.equal(await find(admin, post.id, "?reason=VIOLENCE"), undefined);
  assert.equal(await find(admin, post.id, "?status=resolved"), undefined);
  await decide(admin, post.id, { action: "DISMISS" });
  assert.ok(await find(admin, post.id, "?status=resolved"));
  assert.equal(await w.status(admin, "GET", "/admin/reports?type=X"), 400);
});

test("[043-AC7] dismissing keeps the post, a new report opens it again", async () => {
  const { admin, author, one, two } = await world();
  const post = await w.post(author);
  await report(one, post.id);
  await decide(admin, post.id, { action: "DISMISS" });
  assert.equal(await find(admin, post.id), undefined);
  assert.equal(await w.status(two, "GET", `/posts/${post.id}`), 200);
  assert.deepEqual(await notes(author), []);
  await report(two, post.id, "HATE");
  assert.equal((await find(admin, post.id)).count, 1);
  assert.equal(await find(admin, post.id, "?status=resolved"), undefined);
});

test("[043-AC8] [043-AC9] a hidden post is gone for everyone and comes back with its likes", async () => {
  const { admin, author, one, two } = await world();
  await w.follow(two, author);
  const post = await w.post(author);
  await w.db.like.create({ data: { postId: post.id, accountId: two } });
  await w.ok(two, "POST", "/saves", { postId: post.id });
  const places = async () =>
    Promise.all([
      w.status(two, "GET", `/posts/${post.id}`),
      w.status(author, "GET", `/posts/${post.id}`),
      ...[
        [two, "/feed?variant=following"],
        [two, `/profiles/${author}/content/posts`],
        [author, `/profiles/${author}/content/posts`],
        [two, "/saves"],
        [one, "/explore"],
      ].map(async ([user, url]) => {
        const answer = await w.call(user, "GET", url);
        assert.equal(answer.status, 200, url);
        return JSON.stringify(answer.body).includes(`"id":"${post.id}"`);
      }),
    ]);
  const seen = await places();
  assert.deepEqual(seen.slice(0, 6), [200, 200, true, true, true, true]);
  await report(one, post.id, "HATE");
  await decide(admin, post.id, { action: "HIDE", reason: "HATE" });
  assert.deepEqual(await places(), [
    403,
    403,
    false,
    false,
    false,
    false,
    false,
  ]);
  const [note] = await notes(author);
  assert.equal(note.kind, "CONTENT_REMOVED");
  assert.deepEqual(note.removed, { kind: "POST", reason: "HATE" });
  assert.equal(note.actor.id, author);
  await decide(admin, post.id, { action: "RESTORE" });
  assert.deepEqual((await places()).slice(0, 6), seen.slice(0, 6));
  assert.equal(await w.db.like.count({ where: { postId: post.id } }), 1);
  assert.deepEqual(await notes(author), []);
});

test("[043-AC9] an archived post returns to the archive, not to the feed", async () => {
  const { admin, author, one } = await world();
  const post = await w.post(author);
  await report(one, post.id);
  await w.db.post.update({
    where: { id: post.id },
    data: { state: "ARCHIVED" },
  });
  await decide(admin, post.id, { action: "HIDE", reason: "SPAM" });
  await decide(admin, post.id, { action: "RESTORE" });
  const { state } = await w.db.post.findUnique({ where: { id: post.id } });
  assert.equal(state, "ARCHIVED");
});

test("[043-AC8] [043-AC9] a hidden comment is gone for its writer and the post author, also from the count", async () => {
  const { admin, author, one, two } = await world();
  const post = await w.post(author);
  const comment = await w.db.comment.create({
    data: { postId: post.id, authorId: two, body: "бад" },
  });
  const read = async (user) => [
    (await w.ok(user, "GET", `/comments?postId=${post.id}`)).comments.length,
    (await w.ok(user, "GET", `/posts/${post.id}`)).post?.commentCount ??
      (await w.ok(user, "GET", `/posts/${post.id}`)).commentCount,
  ];
  assert.deepEqual(await read(one), [1, 1]);
  await report(one, comment.id, "HATE", "COMMENT");
  await decide(
    admin,
    comment.id,
    { action: "HIDE", reason: "HATE" },
    "COMMENT",
  );
  for (const user of [one, two, author])
    assert.deepEqual(await read(user), [0, 0]);
  await decide(admin, comment.id, { action: "RESTORE" }, "COMMENT");
  assert.deepEqual(await read(one), [1, 1]);
});

test("[043-AC10] a banned account is logged out, invisible and cannot log in until it is unbanned", async () => {
  const { admin, author, one } = await world();
  const post = await w.post(author);
  await report(one, post.id);
  await w.ok(admin, "POST", `/admin/users/${author}/ban`, {
    reason: "SPAM",
    report: { kind: "POST", targetId: post.id },
  });
  assert.equal(await w.db.session.count({ where: { accountId: author } }), 0);
  assert.equal(await w.status(one, "GET", `/posts/${post.id}`), 403);
  assert.equal(await w.status(one, "GET", `/accounts/${author}`), 404);
  // Шикояте, ки аз он ҳисоб баста шуд, низ ҳал шуд.
  assert.equal(await find(admin, post.id), undefined);
  await w.ok(admin, "POST", `/admin/users/${author}/unban`, {});
  assert.equal(await w.status(one, "GET", `/posts/${post.id}`), 200);
});

test("[043-AC11] an admin cannot ban himself or another admin", async () => {
  const { admin, one } = await world();
  await w.account(one, { role: "ADMIN" });
  for (const id of [admin, one])
    assert.equal(
      await w.status(admin, "POST", `/admin/users/${id}/ban`, {
        reason: "SPAM",
      }),
      403,
    );
});

test("[043-AC12] of two decisions at the same moment only one is kept", async () => {
  const { admin, author, one, two } = await world();
  await w.account(two, { role: "ADMIN" });
  const post = await w.post(author);
  await report(one, post.id);
  const answers = await Promise.all([
    w.code(admin, "POST", path(post.id), { action: "HIDE", reason: "SPAM" }),
    w.code(two, "POST", path(post.id), { action: "DISMISS" }),
  ]);
  const statuses = answers.map(([status]) => status).sort();
  assert.deepEqual(statuses, [200, 409]);
  assert.equal(
    answers.find(([status]) => status === 409)[1],
    "REPORT_RESOLVED",
  );
  assert.equal(
    await w.db.adminAction.count({ where: { targetId: post.id } }),
    1,
  );
});

test("[043-AC13] the journal keeps who, whom, why, also after the accounts are deleted", async () => {
  const { admin, author, one } = await world();
  const post = await w.post(author);
  await report(one, post.id);
  await decide(admin, post.id, { action: "HIDE", reason: "VIOLENCE" });
  const names = await w.db.account.findMany({
    where: { id: { in: [admin, author] } },
    orderBy: { username: "asc" },
  });
  const [second] = await w.people("second");
  await w.account(second, { role: "ADMIN" });
  await w.db.account.deleteMany({ where: { id: { in: [admin, author] } } });
  const { actions } = await w.ok(second, "GET", "/admin/actions");
  const row = actions.find((item) => item.targetId === post.id);
  assert.equal(row.kind, "HIDE");
  assert.equal(row.reason, "VIOLENCE");
  assert.deepEqual(
    [row.accountName, row.adminName],
    names.map((item) => item.username),
  );
});

test("[043-AC14] the numbers and the seven days", async () => {
  const { admin, author, one, two } = await world();
  const before = await w.ok(admin, "GET", "/admin/stats");
  const [first, old] = [await w.post(author), await w.post(author)];
  await report(one, first.id);
  await report(two, first.id);
  await w.db.report.create({
    data: {
      reporterId: one,
      kind: "POST",
      targetId: old.id,
      reason: "SPAM",
      createdAt: new Date(Date.now() - 9 * DAY),
    },
  });
  await decide(admin, first.id, { action: "HIDE", reason: "SPAM" });
  const now = await w.ok(admin, "GET", "/admin/stats");
  assert.equal(now.open, before.open + 1);
  assert.equal(now.today, before.today + 1);
  assert.equal(now.hidden, before.hidden + 1);
  assert.equal(now.days.length, 7);
  assert.equal(now.days.at(-1).count, before.days.at(-1).count + 2);
});

test("[043-AC15] the user search shows the state and the reports, never the email or phone", async () => {
  const { admin, author, one } = await world();
  const post = await w.post(author);
  await report(one, post.id);
  await w.account(author, { phone: "+992900000043" });
  const { username, email } = await w.db.account.findUnique({
    where: { id: author },
  });
  const answer = await w.ok(admin, "GET", `/admin/users?q=${username}`);
  assert.equal(answer.users.length, 1);
  const [user] = answer.users;
  assert.deepEqual([user.posts, user.reports, user.state], [1, 1, "ACTIVE"]);
  const text = JSON.stringify(answer);
  assert.ok(!text.includes(email) && !text.includes("900000043"));
});

test("[043-AC2] the terminal command makes one separate admin and changes the password", async () => {
  const { admin: old } = await world();
  // Фармон танҳо базаи санҷиширо мебинад.
  const run = (input, ...args) =>
    spawnSync(process.execPath, ["prisma/admin.mjs", ...args], {
      env: { ...process.env, LOCAL_DATABASE_URL: testDatabaseUrl() },
      encoding: "utf8",
      input,
    }).status;
  const read = () =>
    w.s.db.account.findUnique({
      where: { username: "admin" },
      include: { sessions: true },
    });

  assert.equal(run("short\nshort\n"), 1);
  assert.equal(run("first-pass-1\nother-pass-1\n"), 1);
  assert.equal(run("first-pass-1\nfirst-pass-1\n", "someone"), 1);
  assert.equal(await read(), null);

  assert.equal(run("first-pass-1\nfirst-pass-1\n"), 0);
  const made = await read();
  assert.equal(made.role, "ADMIN");
  assert.ok(await verifyPassword("first-pass-1", made.passwordHash));
  // Admin-и пештара корбари оддӣ мешавад.
  const before = await w.s.db.account.findUnique({ where: { id: old } });
  assert.equal(before.role, "USER");

  await w.s.db.session.create({
    data: { tokenHash: "admin-old", accountId: made.id },
  });
  assert.equal(run("second-pass-2\nsecond-pass-2\n"), 0);
  const changed = await read();
  assert.equal(changed.id, made.id);
  assert.equal(changed.sessions.length, 0);
  assert.ok(!(await verifyPassword("first-pass-1", changed.passwordHash)));
  assert.ok(await verifyPassword("second-pass-2", changed.passwordHash));
});

test("[043-AC17] nobody can find, follow or write to the admin", async () => {
  const { admin, one } = await world();
  const { username } = await w.s.db.account.findUnique({
    where: { id: admin },
  });
  for (const url of [
    `/accounts/${admin}`,
    `/profiles/${admin}`,
    `/profiles/${admin}/content/posts`,
  ])
    assert.ok([403, 404].includes(await w.status(one, "GET", url)), url);
  for (const [url, body] of [
    ["/follows", { followingId: admin }],
    ["/conversations", { accountId: admin }],
  ]) {
    const status = await w.status(one, "POST", url, body);
    assert.ok([403, 404].includes(status), `${url} ${status}`);
  }
  for (const url of [
    `/search?q=${username}`,
    "/recommendations/accounts",
    `/shares/people?q=${username}`,
  ]) {
    const { status, body } = await w.call(one, "GET", url);
    assert.equal(status, 200, url);
    assert.ok(!JSON.stringify(body ?? "").includes(admin), url);
  }
});

test("[043-AC17] the admin has only the panel: no posts, stories, comments or messages", async () => {
  const { admin, author } = await world();
  const post = await w.post(author);
  for (const [method, url] of [
    ["POST", "/posts"],
    ["POST", "/reels"],
    ["POST", "/stories"],
    ["POST", "/comments"],
    ["POST", "/likes"],
    ["POST", "/follows"],
    ["POST", "/messages"],
    ["POST", "/notes"],
    ["POST", "/uploads/init"],
    ["POST", "/live"],
    ["PATCH", `/profiles/${admin}`],
    ["GET", "/feed"],
    ["GET", `/posts/${post.id}`],
    ["GET", "/Conversations"],
  ])
    assert.equal(
      await w.status(admin, method, url, method === "GET" ? undefined : {}),
      403,
      url,
    );
  await w.ok(admin, "PATCH", "/admin/language", { language: "ru" });
  const me = await w.ok(admin, "GET", "/auth/me");
  assert.equal(me.account.language, "ru");
});
