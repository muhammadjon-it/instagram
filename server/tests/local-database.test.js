import test from "node:test";
import assert from "node:assert/strict";
import { localDatabaseUrl } from "../../prisma/local.mjs";

const local = "postgresql://postgres:secret@localhost:5432/instagram";
const shared = "postgresql://u:secret@ep-x.eu-central-1.aws.neon.tech/neondb";

test("tests and new migrations use the local database, not the shared one", () => {
  assert.equal(
    localDatabaseUrl({ DATABASE_URL: shared, LOCAL_DATABASE_URL: local }),
    local,
  );
  assert.equal(localDatabaseUrl({ DATABASE_URL: local }), local);
});

test("shared database is refused without showing its password", () => {
  for (const env of [
    { DATABASE_URL: shared },
    { DATABASE_URL: local, LOCAL_DATABASE_URL: shared },
    { LOCAL_DATABASE_URL: "nonsense-secret" },
    {},
  ])
    assert.throws(
      () => localDatabaseUrl(env),
      (error) =>
        /LOCAL_DATABASE_URL/.test(error.message) && !/secret/.test(error.stack),
    );
});
