import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { PASSWORD, startSite } from "../helpers/browser.js";

let s;
before(async () => {
  s = await startSite();
});
after(() => s?.close());

test("[005-AC42] likes, comments, reposts and saves of a deactivated account are hidden and come back", async () => {
  await s.reset();
  const ali = await s.account("ali");
  const vali = await s.account("vali");
  const me = s.browser();
  const viewer = s.browser();
  await me.login("ali");
  await viewer.login("vali");
  const post = (author) =>
    s.db.post.create({
      data: {
        authorId: author.id,
        state: "PUBLISHED",
        publishedAt: new Date(),
      },
    });
  const own = await post(vali);
  const his = await post(ali);
  const row = { postId: own.id, accountId: ali.id };
  await s.db.like.create({ data: row });
  await s.db.repost.create({ data: row });
  const parent = await s.db.comment.create({
    data: { postId: own.id, authorId: ali.id, body: "салом" },
  });
  await s.db.comment.create({
    data: {
      postId: own.id,
      authorId: vali.id,
      parentId: parent.id,
      body: "ҷавоб",
    },
  });
  await s.db.save.create({ data: { postId: his.id, accountId: vali.id } });
  await s.db.repost.create({ data: { postId: his.id, accountId: vali.id } });

  const see = async () => {
    const { body } = await viewer.get(`/posts/${own.id}`);
    return {
      counts: [body.likeCount, body.commentCount, body.repostCount],
      likes: (await viewer.get(`/likes?postId=${own.id}`)).body.accounts.length,
      comments: (await viewer.get(`/comments?postId=${own.id}`)).body.comments
        .length,
      replies: (await viewer.get(`/comments/${parent.id}/replies`)).status,
      saved: Boolean((await viewer.get("/saves")).body.items[0].post),
      reposts: (await viewer.get(`/reposts?accountId=${vali.id}`)).body.reposts
        .length,
    };
  };
  const visible = {
    counts: [1, 2, 1],
    likes: 1,
    comments: 1,
    replies: 200,
    saved: true,
    reposts: 1,
  };
  assert.deepEqual(await see(), visible);
  assert.equal(
    (await me.post("/security/deactivate", { password: PASSWORD })).status,
    200,
  );
  assert.deepEqual(await see(), {
    counts: [0, 0, 0],
    likes: 0,
    comments: 0,
    replies: 403,
    saved: false,
    reposts: 0,
  });
  await me.login("ali");
  assert.deepEqual(await see(), visible);
});
