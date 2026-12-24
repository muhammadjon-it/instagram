import { pipeline } from "node:stream/promises";

export async function respond(
  req,
  res,
  { statusCode, headers = {}, body, stream },
) {
  // Агар бадани дархост то охир хонда нашуда бошад, пайваст дубора истифода намешавад.
  if (!req.complete) res.set("connection", "close");
  res.status(statusCode).set(headers);
  if (!stream) return void res.json(body);
  try {
    await pipeline(stream, res);
  } finally {
    // Агар браузер аллакай рафта бошад, pipeline файлро намебандад.
    stream.destroy();
  }
}

export const ok = (body, statusCode = 200) => ({ statusCode, body });
export const withCookies = (result, ...cookies) => ({
  ...result,
  headers: { "set-cookie": cookies },
});
