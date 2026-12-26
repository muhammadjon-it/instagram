import { execFile } from "node:child_process";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { SAFE_ENV } from "./probe.js";

const run = promisify(execFile);
export const seconds = (ms) => (ms / 1000).toFixed(3);

export const encode = (args, output, timeout) =>
  run(
    ffmpeg.path,
    [
      "-y",
      "-nostdin",
      "-v",
      "error",
      ...args,
      "-map_metadata",
      "-1",
      "-threads",
      "2",
      output,
    ],
    { env: SAFE_ENV, timeout, maxBuffer: 16_000_000, windowsHide: true },
  );
