import test from "node:test";
import assert from "node:assert/strict";
import { createPublicationService } from "../src/services/publication.js";

test("[001-AC8] publication service enforces state transitions", async () => {
  const calls = [];
  const db = {
    post: { updateMany: async (args) => (calls.push(args), { count: 1 }) },
  };
  const service = createPublicationService(db, "post");
  assert.equal(
    await service.transition({ id: "p1" }, "PROCESSING", "PUBLISHED"),
    1,
  );
  assert.deepEqual(calls[0], {
    where: { id: "p1", state: "PROCESSING" },
    data: { state: "PUBLISHED" },
  });
  await assert.rejects(
    () => service.transition({ id: "p1" }, "PUBLISHED", "PROCESSING"),
    /INVALID_PUBLICATION_TRANSITION/,
  );
});
