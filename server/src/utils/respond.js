import { pipeline } from "node:stream/promises";

export async function respond(
  req,
  res,
  { statusCode, headers = {}, body, stream },
) {
  // Агар бадани дархост то охир хонда нашуда бошад, пайваст дубора истифода намешавад.
  if (!req.complete) res.set("connection", "close");
  res.status(statusCode).set(headers);
  if (stream) await pipeline(stream, res);
  else res.json(body);
}

export const ok = (body, statusCode = 200) => ({ statusCode, body });
export const withCookies = (result, ...cookies) => ({
  ...result,
  headers: { "set-cookie": cookies },
});
