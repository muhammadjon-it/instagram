import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { cropBox } from "../../src/media/crop.js";
import {
  makeAccount,
  makeVideo,
  startStack,
  withOrientation,
} from "../helpers/env.js";

const run = promisify(execFile);
const COLOURS = {
  red: [255, 0, 0],
  lime: [0, 255, 0],
  blue: [0, 0, 255],
  yellow: [255, 255, 0],
};
// 200x160: боло сурх ва сабз, поён кабуд ва зард.
const FOUR = [
  "-f",
  "lavfi",
  "-i",
  "color=red:s=200x160:r=10:d=1,format=rgb24,drawbox=100:0:100:80:lime:fill,drawbox=0:80:100:80:blue:fill,drawbox=100:80:100:80:yellow:fill",
];

let s;
let ali;
let dir;
before(async () => {
  s = await startStack();
  ali = await makeAccount(s.db, "c_ali");
  dir = await mkdtemp(path.join(os.tmpdir(), "instagram-crop-"));
});
after(async () => {
  await s?.close();
  await rm(dir, { recursive: true, force: true });
});

const four = async (name, args) =>
  readFile(await makeVideo(dir, name, [...FOUR, ...args]));
const photo = () => four("four.jpg", ["-frames:v", "1", "-q:v", "1"]);

async function publish(stack, kind, mimeType, bytes, crop, aspect) {
  const { id } = await stack.put(ali.id, kind, mimeType, bytes);
  const made = await stack.call(ali.id, "POST", "/api/posts", {
    aspect,
    media: [{ id, ...crop }],
  });
  assert.equal(made.status, 201, JSON.stringify(made.body));
  await stack.pipeline.idle();
  const { body } = await stack.call(
    ali.id,
    "GET",
    `/api/posts/${made.body.id}`,
  );
  assert.equal(body.state, "PUBLISHED");
  const res = await fetch(`${stack.base}/api/media/${id}`, {
    headers: { "x-test-user": ali.id },
  });
  return { media: body.media[0], bytes: Buffer.from(await res.arrayBuffer()) };
}

// Рангҳое, ки дар файли додашуда мондаанд.
async function coloursOf(bytes) {
  const file = path.join(dir, "served");
  await writeFile(file, bytes);
  const { stdout } = await run(
    ffmpeg.path,
    [
      "-v",
      "error",
      "-i",
      file,
      "-vf",
      "scale=8:8:flags=area",
      "-frames:v",
      "1",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "pipe:1",
    ],
    { encoding: "buffer" },
  );
  const seen = new Set();
  const far = (rgb, i) =>
    rgb.reduce((sum, value, c) => sum + Math.abs(value - stdout[i + c]), 0);
  for (let i = 0; i < stdout.length; i += 3)
    seen.add(
      Object.keys(COLOURS).sort(
        (a, b) => far(COLOURS[a], i) - far(COLOURS[b], i),
      )[0],
    );
  return [...seen];
}

test("[004-AC5] the box covers the frame and moves only inside the free space", () => {
  const size = { width: 200, height: 160 };
  assert.deepEqual(cropBox(size, { aspect: 1, x: 0.5, y: 0.5, zoom: 1 }), {
    left: 20,
    top: 0,
    width: 160,
    height: 160,
  });
  assert.deepEqual(cropBox(size, { aspect: 1, x: 1, y: 1, zoom: 2 }), {
    left: 120,
    top: 80,
    width: 80,
    height: 80,
  });
  assert.deepEqual(cropBox(size, { aspect: 1.25, x: 0, y: 0, zoom: 1 }), {
    left: 0,
    top: 0,
    ...size,
  });
});

test("[004-AC5] a turned photo keeps only the chosen corner", async () => {
  // Самти 6: акс 90° ба рост гардонда мешавад, чап-боло кабуд ва рост-боло сурх мешавад.
  const turned = withOrientation(await photo(), 6);
  for (const [x, colour] of [
    [0, "blue"],
    [1, "red"],
  ]) {
    const { media, bytes } = await publish(
      s,
      "post-image",
      "image/jpeg",
      turned,
      { x, y: 0, zoom: 2.5 },
      0.8,
    );
    assert.deepEqual(await coloursOf(bytes), [colour]);
    assert.ok(Math.abs(media.width / media.height - 0.8) < 0.03);
  }
});

test("[004-AC5] a video keeps only the chosen corner", async () => {
  const video = await four("four.mp4", ["-pix_fmt", "yuv420p"]);
  const { media, bytes } = await publish(
    s,
    "post-video",
    "video/mp4",
    video,
    { x: 1, y: 1, zoom: 2.5 },
    1,
  );
  assert.deepEqual(await coloursOf(bytes), ["yellow"]);
  assert.equal(media.width, media.height);
});

test("[004-AC5] the cut copy is served even when it is larger", async () => {
  const other = await startStack({
    db: s.db,
    optimize: async ({ output }) => {
      await writeFile(output, "CUT");
      return {
        cropped: true,
        mimeType: "image/webp",
        byteSize: 50_000_000,
        width: 1,
        height: 1,
      };
    },
  });
  const { bytes } = await publish(
    other,
    "post-image",
    "image/jpeg",
    await photo(),
    { zoom: 2 },
    1,
  );
  assert.equal(bytes.toString(), "CUT");
  await other.close({ keep: true });
});
