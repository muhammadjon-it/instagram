import { isIP } from "node:net";

const plain = (address = "") => address.trim().replace(/^::ffff:/i, "");
const isLoopback = (address) => address === "::1" || address.startsWith("127.");

// Суроғаи шабакаи меҳмон. X-Forwarded-For-ро танҳо аз сервери веби худамон (ҳамин компютер) қабул мекунем (ADR-0029).
export function visitorAddress(req) {
  const peer = plain(req.socket.remoteAddress);
  const forwarded = plain(req.headers["x-forwarded-for"]?.split(",").at(-1));
  return isLoopback(peer) && isIP(forwarded) ? forwarded : peer;
}
