import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough, Readable } from "node:stream";
import { respond } from "../src/utils/respond.js";

test("[004-AC30] a file is closed when the browser leaves before the answer", async () => {
  const res = Object.assign(new PassThrough(), {
    status: () => res,
    set: () => res,
  });
  res.destroy();
  await new Promise((resolve) => res.once("close", resolve));
  const stream = Readable.from(["файл"]);
  await assert.rejects(
    respond({ complete: true }, res, { statusCode: 200, stream }),
  );
  // Файли кушодаи партофташуда дар Node 26 тамоми серверро мекушад.
  assert.equal(stream.destroyed, true);
});
