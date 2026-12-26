import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
before(async () => {
  w = await startReels();
});
after(() => w?.close());

let n = 0;
const person = (visibility) => w.person(`biz${++n}`, visibility);
const state = async (who) => {
  const row = await w.db.account.findUnique({ where: { id: who.id } });
  return [row.accountType, row.visibility];
};
const profile = (viewer, who) => w.api(viewer, "GET", `/profiles/${who.id}`);

test("[011-AC1] [011-AC2] [011-AC5] a new account is Personal; the switch is saved and Private is refused", async () => {
  const me = await person();
  assert.deepEqual(await state(me), ["PERSONAL", "PUBLIC"]);
  assert.equal((await w.api(me, "GET", "/business")).accountType, "PERSONAL");
  assert.deepEqual(
    await w.code(me, "POST", "/business", { category: "KING" }),
    [400, "VALIDATION_FAILED"],
  );
  assert.deepEqual(await w.code(me, "POST", "/business", {}), [
    400,
    "VALIDATION_FAILED",
  ]);
  const made = await w.api(me, "POST", "/business", { category: "SHOP" });
  assert.equal(made.accountType, "BUSINESS");
  assert.equal(made.category, "SHOP");
  assert.deepEqual(await w.code(me, "POST", "/business", { category: "ART" }), [
    409,
    "CONFLICT",
  ]);
  assert.equal(
    await w.status(me, "PATCH", `/accounts/${me.id}/visibility`, {
      visibility: "PRIVATE",
    }),
    400,
  );
  assert.deepEqual(await state(me), ["BUSINESS", "PUBLIC"]);
});

test("[011-AC3] [011-AC4] a Private account opens only with clear consent, and waiting requests are accepted", async () => {
  const [me, fan] = [await person("PRIVATE"), await person()];
  await w.api(fan, "POST", "/follows", { followingId: me.id });
  for (const makePublic of [undefined, false, "true"])
    assert.deepEqual(
      await w.code(me, "POST", "/business", { category: "SHOP", makePublic }),
      [409, "PUBLIC_REQUIRED"],
    );
  assert.deepEqual(await state(me), ["PERSONAL", "PRIVATE"]);
  assert.equal(await w.db.business.count({ where: { accountId: me.id } }), 0);
  // Хато дар маълумот низ ҳеҷ чизро иваз намекунад.
  await w.api(
    me,
    "POST",
    "/business",
    { category: "SHOP", phone: "abc", makePublic: true },
    400,
  );
  assert.deepEqual(await state(me), ["PERSONAL", "PRIVATE"]);

  await w.api(me, "POST", "/business", { category: "SHOP", makePublic: true });
  assert.deepEqual(await state(me), ["BUSINESS", "PUBLIC"]);
  const { privateSince } = await w.db.account.findUnique({
    where: { id: me.id },
  });
  assert.equal(privateSince, null);
  assert.equal((await profile(fan, me)).followStatus, "ACCEPTED");
});

test("[011-AC4] Business and Private never meet when both are asked at once", async () => {
  for (let i = 0; i < 5; i++) {
    const me = await person();
    await Promise.all([
      w.status(me, "POST", "/business", { category: "SHOP" }),
      w.status(me, "PATCH", `/accounts/${me.id}/visibility`, {
        visibility: "PRIVATE",
      }),
    ]);
    assert.notDeepEqual(await state(me), ["BUSINESS", "PRIVATE"]);
  }
});

test("[011-AC7] [011-AC8] [011-AC9] contact: checked, hidden until allowed, never filled from the login email", async () => {
  const [me, other] = [await person(), await person()];
  await w.api(me, "POST", "/business", {
    category: "RESTAURANT",
    phone: "+992 (90) 123-45-67",
    email: "Shop@Example.tj",
    address: "Душанбе, Рӯдакӣ 1",
    showPhone: true,
  });
  const mine = await w.api(me, "GET", "/business");
  assert.equal(mine.phone, "+992901234567");
  assert.equal(mine.email, "shop@example.tj");
  assert.deepEqual((await profile(other, me)).business, {
    category: "RESTAURANT",
    phone: "+992901234567",
  });
  // Ҳеҷ ҷавоби дигар ҳам маълумоти пинҳонро намедиҳад.
  for (const url of [
    `/profiles/${me.id}`,
    `/profiles/by-username/${me.username}`,
    `/accounts/${me.id}`,
  ]) {
    const text = JSON.stringify(await w.api(other, "GET", url));
    assert.ok(!text.includes("shop@example.tj") && !text.includes("Рӯдакӣ"));
  }
  await w.api(me, "PATCH", "/business", { showEmail: true, showPhone: false });
  assert.deepEqual((await profile(other, me)).business, {
    category: "RESTAURANT",
    email: "shop@example.tj",
  });
  // Холӣ кардани майдон намоишро низ хомӯш мекунад.
  const cleared = await w.api(me, "PATCH", "/business", { email: "" });
  assert.deepEqual([cleared.email, cleared.showEmail], [null, false]);

  const refused = async (body, field, code) => {
    const res = await w.s.call(me.id, "PATCH", "/api/business", body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(res.body.fieldErrors[field]?.code, code);
  };
  await refused({ phone: "12" }, "phone", "INVALID");
  await refused({ phone: 992901234567 }, "phone", "INVALID");
  await refused({ email: "no" }, "email", "INVALID");
  await refused({ address: "х".repeat(201) }, "address", "TOO_LONG");
  await refused({ address: "a\u0000b" }, "address", "INVALID");
  await refused({ showEmail: true }, "email", "REQUIRED");
  await refused({ category: null }, "category", "INVALID");

  const plain = await person();
  await w.api(plain, "POST", "/business", { category: "OTHER" });
  assert.equal((await w.api(plain, "GET", "/business")).email, null);
  assert.deepEqual((await profile(other, plain)).business, {
    category: "OTHER",
  });
});

test("[011-AC6] back to Personal: the profile loses category and contact, posts, followers and the owner's data stay", async () => {
  const [me, fan] = [await person(), await person()];
  await w.follow(fan, me);
  await w.reel(me);
  await w.api(me, "POST", "/business", {
    category: "SPORT",
    phone: "+992901234567",
    showPhone: true,
  });
  const back = await w.api(me, "DELETE", "/business");
  assert.equal(back.accountType, "PERSONAL");
  const seen = await profile(fan, me);
  assert.equal(seen.accountType, "PERSONAL");
  assert.equal(seen.business, null);
  assert.deepEqual(seen.counts, { posts: 1, followers: 1, following: 0 });
  assert.equal((await w.api(me, "GET", "/business")).phone, "+992901234567");
  assert.deepEqual(
    await w.code(me, "PATCH", "/business", { category: "SHOP" }),
    [403, "BUSINESS_ONLY"],
  );
  // Акнун Private боз мумкин аст, ва гузариши дубора маълумоти пешинаро дорад.
  await w.api(me, "PATCH", `/accounts/${me.id}/visibility`, {
    visibility: "PRIVATE",
  });
  const again = await w.api(me, "POST", "/business", {
    category: "SPORT",
    makePublic: true,
  });
  assert.equal(again.phone, "+992901234567");
});
