import crypto from "node:crypto";
import { invalid } from "../utils/errors.js";

const LIST_TTL_MS = 30 * 60_000;
const LISTS_PER_NAME = 5;

// Рӯйхатҳои тайёри тавсия дар хотира: тамошои нав тартиби саҳифаҳоро вайрон намекунад (ADR-0038, ADR-0040).
// name: Home, Reels ё филтри Explore, то курсори як рӯйхат дар дигараш кор накунад.
export function createRankedLists({ now = () => new Date() } = {}) {
  const lists = new Map();
  return {
    add(accountId, ids, name = "") {
      for (const [key, list] of lists)
        if (list.until <= now()) lists.delete(key);
      const own = [...lists].filter(
        ([, list]) => list.accountId === accountId && list.name === name,
      );
      const extra = Math.max(0, own.length - LISTS_PER_NAME + 1);
      for (const [key] of own.slice(0, extra)) lists.delete(key);
      const key = crypto.randomUUID();
      lists.set(key, {
        accountId,
        name,
        ids,
        until: new Date(now().getTime() + LIST_TTL_MS),
      });
      return key;
    },
    get(accountId, key, name = "") {
      const list = lists.get(key);
      return list?.accountId === accountId &&
        list.name === name &&
        list.until > now()
        ? list.ids
        : null;
    },
    // Reset Recommendations (R-074).
    drop(accountId) {
      for (const [key, list] of lists)
        if (list.accountId === accountId) lists.delete(key);
    },
  };
}

// Як саҳифаи рӯйхат. build: ID-ҳо бо тартиб. load(ids): маводи ҳоло дастрас бо ҳамон тартиб,
// пас ҳуқуқ барои ҳар саҳифа аз нав санҷида мешавад.
export async function readRanked(
  lists,
  { viewerId, name, cursor, size, build, load },
) {
  const [, key, at] = /^([\w-]{36})\.(\d{1,3})$/.exec(cursor ?? "") ?? [];
  if (cursor && !key) throw invalid("cursor");
  let ids = key ? lists.get(viewerId, key, name) : null;
  let id = key;
  let offset = Number(at ?? 0);
  // Рӯйхат гум шуд (бозоғозии сервер): нав сохта мешавад, такрорҳоро браузер мепартояд.
  if (!ids) {
    ids = await build();
    id = lists.add(viewerId, ids, name);
    offset = 0;
  }
  const items = [];
  while (items.length < size && offset < ids.length) {
    const part = ids.slice(offset, offset + size - items.length);
    offset += part.length;
    items.push(...(await load(part)));
  }
  return { items, nextCursor: offset < ids.length ? `${id}.${offset}` : null };
}
