import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
before(async () => {
  w = await startReels();
});
after(() => w?.close());

let n = 0;
const person = (visibility) => w.person(`acc${++n}`, visibility);
const suggest = (who) => w.all(who, "/recommendations/accounts", "accounts");
const namesOf = (rows) => rows.map((row) => row.username);
const clean = () => w.db.account.deleteMany();

test("[012-AC14] order: mutual friends, who follows me, the topic score, followers", async () => {
  await clean();
  const [me, friend, second] = [await person(), await person(), await person()];
  await w.follow(me, friend);
  await w.follow(me, second);
  const [plain, popular, tasty, fan, one, two] = [
    await person(),
    await person(),
    await person(),
    await person(),
    await person(),
    await person(),
  ];
  await w.follow(friend, one);
  await w.follow(friend, two);
  await w.follow(second, two);
  await w.follow(fan, me);
  await w.follow(plain, popular);
  await w.post(tasty, { topics: ["FOOD"] });
  const liked = await w.post(friend, { topics: ["FOOD"] });
  await w.api(me, "POST", "/saves", { postId: liked.id });
  const rows = await suggest(me);
  assert.deepEqual(
    namesOf(rows),
    namesOf([two, one, fan, tasty, popular, plain]),
  );
  assert.deepEqual(
    rows.slice(0, 4).map((row) => row.reason),
    [
      {
        kind: "MUTUAL",
        usernames: [friend.username, second.username].sort(),
        count: 2,
      },
      { kind: "MUTUAL", usernames: [friend.username], count: 1 },
      { kind: "FOLLOWS_YOU", usernames: [], count: 0 },
      { kind: "FOR_YOU", usernames: [], count: 0 },
    ],
  );
});

test("[012-AC14] self, follows, requests, Block both ways, closed accounts and Don't suggest are not there", async () => {
  await clean();
  const me = await person();
  const others = {};
  for (const key of [
    "followed",
    "requested",
    "blocked",
    "blocker",
    "inactive",
    "refused",
    "open",
  ])
    others[key] = await person();
  await w.follow(me, others.followed);
  await w.follow(me, others.requested, "PENDING");
  await w.api(me, "PATCH", `/profiles/${others.blocked.id}/restriction`, {
    blocked: true,
  });
  await w.api(others.blocker, "PATCH", `/profiles/${me.id}/restriction`, {
    blocked: true,
  });
  await w.db.account.update({
    where: { id: others.inactive.id },
    data: { state: "DEACTIVATED" },
  });
  await w.api(me, "DELETE", `/profiles/${others.refused.id}/suggestions`);
  assert.deepEqual(namesOf(await suggest(me)), [others.open.username]);
  await w.api(me, "PUT", `/profiles/${others.refused.id}/suggestions`);
  assert.equal((await suggest(me)).length, 2, "Don't suggest can be undone");
});

test("[012-AC15] mutual friends of a Private profile are neither named nor used for the order", async () => {
  await clean();
  const [me, friend, closed, open] = [
    await person(),
    await person(),
    await person("PRIVATE"),
    await person(),
  ];
  await w.follow(me, friend);
  await w.follow(friend, closed);
  await w.follow(friend, open);
  const rows = await suggest(me);
  assert.deepEqual(namesOf(rows), [open.username, closed.username]);
  assert.deepEqual(rows[1].reason, {
    kind: "FOR_YOU",
    usernames: [],
    count: 0,
  });
});

test("[012-AC16] See All comes in pages without repeats", async () => {
  await clean();
  const me = await person();
  for (let i = 0; i < 45; i++) await person();
  const first = await w.api(me, "GET", "/recommendations/accounts");
  assert.equal(first.accounts.length, 20);
  const rows = await suggest(me);
  assert.equal(new Set(namesOf(rows)).size, 45);
});

test("[012-AC33] the lists of choices are private, and every row can be undone", async () => {
  const [me, author, other] = [await person(), await person(), await person()];
  const [liked, bad, hidden] = [
    await w.post(author),
    await w.reel(author),
    await w.post(author),
  ];
  const list = async (who, name) =>
    (
      await w.all(who, `/recommendations/preferences?list=${name}`, "items")
    ).map((item) => item.id);
  await w.api(me, "PUT", `/posts/${liked.id}/preference`, {
    kind: "INTERESTED",
  });
  await w.api(me, "PUT", `/posts/${bad.id}/preference`, {
    kind: "NOT_INTERESTED",
  });
  await w.api(me, "PUT", `/hidden-posts/${hidden.id}`);
  await w.api(me, "DELETE", `/profiles/${author.id}/suggestions`);
  const all = {
    interested: [liked.id, `/posts/${liked.id}/preference`, "DELETE"],
    "not-interested": [bad.id, `/posts/${bad.id}/preference`, "DELETE"],
    hidden: [hidden.id, `/hidden-posts/${hidden.id}`, "DELETE"],
    accounts: [author.id, `/profiles/${author.id}/suggestions`, "PUT"],
  };
  for (const [name, [id, url, method]] of Object.entries(all)) {
    assert.deepEqual(await list(me, name), [id], name);
    assert.deepEqual(await list(other, name), [], name);
    await w.api(me, method, url);
    assert.deepEqual(await list(me, name), [], `${name}: undone`);
  }
  assert.equal(
    await w.status(me, "GET", "/recommendations/preferences?list=x"),
    400,
  );
  // Посте, ки дигар дастрас нест, бе мазмун мемонад, вале бекор мешавад.
  await w.api(me, "PUT", `/posts/${liked.id}/preference`, {
    kind: "INTERESTED",
  });
  await w.db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  const page = await w.api(
    me,
    "GET",
    "/recommendations/preferences?list=interested",
  );
  assert.deepEqual(page.items, [{ id: liked.id, post: null }]);
  await w.api(me, "DELETE", `/posts/${liked.id}/preference`);
  assert.deepEqual(await list(me, "interested"), []);
});
