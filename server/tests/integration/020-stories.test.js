import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { makeVideo } from "../helpers/env.js";
import { DAY, HOUR, startStories } from "../helpers/stories.js";
import { renderBoomerang } from "../../src/media/reelRender.js";
import { sendReminders } from "../../src/services/storyReminder.js";

let w;
before(async () => {
  w = await startStories();
});
after(() => w?.s.close());

const at = { x: 0.5, y: 0.5 };
const QUIZ = {
  ...at,
  kind: "QUIZ",
  question: "Пойтахт?",
  options: ["Хуҷанд", "Душанбе"],
  correct: 1,
};
const TEXT = {
  ...at,
  kind: "TEXT",
  text: "Салом",
  font: "serif",
  color: "#ffffff",
  background: null,
  size: 1.5,
};
const create = async (user, body, status = 201) => {
  const media = await w.media(user);
  const answer = await w.call(
    user,
    "POST",
    "/stories",
    { mediaId: media.id, ...body },
    { "idempotency-key": crypto.randomUUID() },
  );
  assert.equal(answer.status, status, JSON.stringify(answer.body));
  return answer.body;
};
const read = (user, id) => w.ok(user, "GET", `/stories/${id}`);
const answer = (user, story, element, body) =>
  w.call(
    user,
    "POST",
    `/stories/${story.id}/elements/${element.id}/answers`,
    body,
    { "idempotency-key": crypto.randomUUID() },
  );

test("[020-AC1] [020-AC2] the correct quiz answer stays hidden until the viewer answers, once", async () => {
  const [author, viewer, other] = await w.people("a", "b", "c");
  const story = await create(author, { elements: [QUIZ] });
  assert.equal(story.elements[0].correct, 1);
  const before = await read(viewer, story.id);
  assert.equal(JSON.stringify(before).includes('"correct":1'), false);
  assert.deepEqual(
    [before.elements[0].correct, before.elements[0].results],
    [null, null],
  );
  const { body } = await answer(viewer, story, before.elements[0], {
    choice: 0,
  });
  assert.deepEqual([body.answer, body.correct, body.results], [0, 1, null]);
  await answer(viewer, story, before.elements[0], { choice: 1 });
  assert.equal((await read(viewer, story.id)).elements[0].answer, 0);
  assert.deepEqual(
    (await read(author, story.id)).elements[0].results,
    [100, 0],
  );
  const url = `/stories/${story.id}/elements/${story.elements[0].id}/answers`;
  assert.equal((await w.ok(author, "GET", url)).answers[0].choice, 0);
  assert.equal(await w.status(other, "GET", url), 403);
});

test("[020-AC1] a quiz has 2–4 answers and one existing correct answer", async () => {
  const [author] = await w.people("a");
  for (const wrong of [
    { options: ["як"] },
    { options: ["1", "2", "3", "4", "5"] },
    { correct: 2 },
    { correct: undefined },
  ])
    await create(author, { elements: [{ ...QUIZ, ...wrong }] }, 400);
});

test("[020-AC3] [020-AC4] a countdown reminds the viewer exactly once at its time", async () => {
  const [author, viewer] = await w.people("a", "b");
  const endsAt = new Date(Date.now() + HOUR).toISOString();
  const story = await create(author, {
    elements: [{ ...at, kind: "COUNTDOWN", name: "Соли нав", endsAt }],
  });
  const url = `/stories/${story.id}/elements/${story.elements[0].id}/reminder`;
  await w.ok(viewer, "PUT", url);
  await w.ok(viewer, "PUT", url);
  assert.equal((await read(viewer, story.id)).elements[0].reminded, true);
  assert.equal(await w.status(author, "PUT", url), 403);
  await sendReminders(w.db, new Date());
  const list = async () =>
    (await w.ok(viewer, "GET", "/notifications")).notifications;
  assert.equal((await list()).length, 0);
  const late = new Date(Date.now() + 2 * HOUR);
  await Promise.all([sendReminders(w.db, late), sendReminders(w.db, late)]);
  await sendReminders(w.db, late);
  const rows = await list();
  assert.deepEqual(
    rows.map((row) => [row.kind, row.text]),
    [["COUNTDOWN", "Соли нав"]],
  );
  await create(
    author,
    {
      elements: [
        {
          ...at,
          kind: "COUNTDOWN",
          name: "Дина",
          endsAt: new Date(Date.now() - HOUR).toISOString(),
        },
      ],
    },
    400,
  );
});

test("[020-AC5] [020-AC6] [020-AC7] Add Yours lists only active stories the viewer may see", async () => {
  const [author, friend, viewer] = await w.people("a", "b", "c");
  const first = await create(author, {
    elements: [{ ...at, kind: "ADD_YOURS", prompt: "Субҳи шумо" }],
  });
  const { chainId } = first.elements[0];
  const joined = await create(friend, {
    elements: [{ ...at, kind: "ADD_YOURS", chainId }],
  });
  assert.equal(joined.elements[0].prompt, "Субҳи шумо");
  const seen = async (who) =>
    (await w.ok(who, "GET", `/stories/chains/${chainId}`)).stories.map(
      (story) => story.id,
    );
  assert.deepEqual(new Set(await seen(viewer)), new Set([first.id, joined.id]));
  await w.block(friend, viewer);
  assert.deepEqual(await seen(viewer), [first.id]);
  await w.expire(first.id);
  assert.equal(
    await w.status(viewer, "GET", `/stories/chains/${chainId}`),
    403,
  );
  await create(
    viewer,
    { elements: [{ ...at, kind: "ADD_YOURS", chainId }] },
    403,
  );
});

test("[020-AC8] text and drawing keep the same place, wrong values are refused", async () => {
  const [author, viewer] = await w.people("a", "b");
  const draw = {
    kind: "DRAW",
    x: 0,
    y: 0,
    strokes: [{ color: "#ed4956", width: 0.02, points: [0.1, 0.2, 0.3, 0.4] }],
  };
  const story = await create(author, { elements: [TEXT, draw] });
  const { elements } = await read(viewer, story.id);
  const { id: _, ...text } = elements.find((e) => e.kind === "TEXT");
  assert.deepEqual(text, TEXT);
  assert.deepEqual(
    elements.find((e) => e.kind === "DRAW").strokes,
    draw.strokes,
  );
  for (const wrong of [
    { ...TEXT, font: "comic" },
    { ...TEXT, color: "red;position:fixed" },
    { ...TEXT, size: 9 },
    { ...TEXT, text: "я".repeat(201) },
    { ...draw, strokes: [{ ...draw.strokes[0], points: [0.1, 2] }] },
    { ...draw, strokes: [] },
  ])
    await create(author, { elements: [wrong] }, 400);
});

test("[020-AC10] Boomerang plays the first two seconds forward and back without sound", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "boomerang-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const input = await makeVideo(dir, "clip.mp4", [
    ...["-f", "lavfi", "-i", "testsrc=size=320x240:rate=30:duration=3"],
    ...["-f", "lavfi", "-i", "sine=duration=3"],
    ...["-pix_fmt", "yuv420p", "-shortest"],
  ]);
  const made = await renderBoomerang({
    input,
    once: path.join(dir, "once.mp4"),
    output: path.join(dir, "out.mp4"),
  });
  // 2 сония пеш ва 2 сония қафо, 3 бор.
  assert.ok(Math.abs(made.durationMs - 12_000) < 500, String(made.durationMs));
  const [author] = await w.people("a");
  const init = (body) =>
    w.call(
      author,
      "POST",
      "/uploads/init",
      { kind: "story", byteSize: 10, effect: "BOOMERANG", ...body },
      { "idempotency-key": crypto.randomUUID() },
    );
  const video = await init({ mimeType: "video/mp4", durationMs: 3000 });
  assert.equal(video.status, 201);
  assert.equal((await init({ mimeType: "image/png" })).status, 400);
});

test("[020-AC11] [020-AC12] within 15 minutes elements change, views, likes and the 24 hours stay", async () => {
  const [author, viewer] = await w.people("a", "b");
  const story = await create(author, { elements: [TEXT, QUIZ] });
  await w.ok(viewer, "PUT", `/stories/${story.id}/view`);
  await w.ok(viewer, "PUT", `/stories/${story.id}/like`);
  const [text, quiz] = ["TEXT", "QUIZ"].map((kind) =>
    story.elements.find((element) => element.kind === kind),
  );
  const patch = (elements) =>
    w.call(author, "PATCH", `/stories/${story.id}`, { elements });
  const changed = await patch([{ ...text, text: "Хайр" }, quiz]);
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  const now = await read(viewer, story.id);
  assert.equal(now.elements.find((e) => e.id === text.id).text, "Хайр");
  assert.equal(now.viewer.liked, true);
  assert.equal(now.expiresAt, story.expiresAt);
  await answer(viewer, story, quiz, { choice: 1 });
  assert.equal((await patch([text])).body.code, "ELEMENT_ANSWERED");
  assert.equal(
    (await patch([text, { ...quiz, correct: 0 }])).body.code,
    "ELEMENT_ANSWERED",
  );
  assert.equal((await patch([quiz])).status, 200);
  assert.equal(
    await w.db.storyAnswer.count({ where: { elementId: quiz.id } }),
    1,
  );
  assert.equal(
    await w.status(viewer, "PATCH", `/stories/${story.id}`, { elements: [] }),
    403,
  );
  const old = await w.story(author, { age: 16 * 60_000 });
  assert.deepEqual(
    await w.code(author, "PATCH", `/stories/${old.id}`, { elements: [] }),
    [409, "EDIT_TIME_OVER"],
  );
  assert.ok(new Date(story.expiresAt) - Date.now() < DAY);
});

test("[020-AC13] only the author sees how much of the story each viewer watched", async () => {
  const [author, viewer] = await w.people("a", "b");
  const { id } = await w.story(author);
  await w.ok(viewer, "PUT", `/stories/${id}/view`);
  await w.ok(viewer, "POST", `/stories/${id}/watch`, { percent: 80 });
  await w.ok(viewer, "POST", `/stories/${id}/watch`, { percent: 30 });
  const { viewers } = await w.ok(author, "GET", `/stories/${id}/viewers`);
  assert.equal(viewers[0].watched, 80);
  assert.equal(await w.status(viewer, "GET", `/stories/${id}/viewers`), 403);
  assert.equal("watched" in (await read(viewer, id)).viewer, false);
  assert.equal(
    await w.status(viewer, "POST", `/stories/${id}/watch`, { percent: 101 }),
    400,
  );
});
