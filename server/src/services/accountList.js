import { appError, forbidden } from "../utils/errors.js";
import { readAccounts, readCookie } from "../utils/cookies.js";
import { toAccount } from "./account.js";
import { endSession, readSession } from "./sessions.js";

// Ҳисоби ҷорӣ ва то 4 ҳисоби дигари ҳамин браузер (R-032).
const MAX_OTHERS = 4;

const readOthers = (headers) => readAccounts(headers).slice(0, MAX_OTHERS);

const accountOf = (db, session) =>
  session &&
  db.account.findUnique({
    where: { id: session.accountId },
    include: { profile: true },
  });

export function createAccountList({ db, now, headers }) {
  const currentToken = readCookie(headers, "ig_session");
  const others = readOthers(headers);

  // Ҳисоби ҷорӣ ҳамчун банди рӯйхат, ё null, агар сессияаш баста бошад.
  async function current() {
    const row = await accountOf(db, await readSession(db, currentToken, now()));
    return row
      ? { id: row.id, username: row.username, token: currentToken }
      : null;
  }

  return {
    currentToken,

    // Рӯйхат баъди вуруд ба ҳисоби id. ended: сессияҳое, ки ба ҷояшон сессияи нав меояд.
    async join(id, add) {
      const rest = others.filter((item) => item.id !== id);
      const ended = others
        .filter((item) => item.id === id)
        .map((item) => item.token);
      const mine = add ? await current() : null;
      if (mine && mine.id !== id) rest.push(mine);
      else if (currentToken) ended.push(currentToken);
      if (rest.length > MAX_OTHERS) throw appError(409, "ACCOUNT_LIMIT");
      return { others: rest, ended };
    },

    async list(actorId) {
      const items = [];
      const me = await db.account.findUnique({
        where: { id: actorId },
        include: { profile: true },
      });
      const toItem = (row, isCurrent) => ({
        id: row.id,
        username: row.username,
        avatarMediaId: row.profile?.avatarMediaId ?? null,
        current: isCurrent,
        active: true,
      });
      items.push(toItem(me, true));
      for (const { id, username, token } of others) {
        const session = await readSession(db, token, now());
        items.push(
          session?.accountId === id
            ? toItem(await accountOf(db, session), false)
            : {
                id,
                username,
                avatarMediaId: null,
                current: false,
                active: false,
              },
        );
      }
      return { accounts: items };
    },

    // Гузариш бе парол, танҳо бо сессияи зиндаи худи ҳамон ҳисоб.
    async switchTo(id) {
      const target = others.find((item) => item.id === id);
      if (!target) throw forbidden();
      const session = await readSession(db, target.token, now());
      if (session?.accountId !== id) throw appError(409, "ACCOUNT_SIGNED_OUT");
      const mine = await current();
      const rest = others.filter((item) => item !== target);
      return {
        session: target.token,
        account: toAccount(await accountOf(db, session), id),
        others: mine ? [...rest, mine] : rest,
      };
    },

    // all: ҳамаи ҳисобҳо. Вагарна танҳо ҷорӣ, ва агар дигаре зинда бошад, он кушода мешавад.
    async leave(all) {
      const ended = [currentToken, ...(all ? others.map((o) => o.token) : [])];
      for (const token of ended) await endSession(db, token);
      const rest = all ? [] : [...others];
      for (const item of rest) {
        const session = await readSession(db, item.token, now());
        if (session?.accountId !== item.id) continue;
        return {
          ended,
          session: item.token,
          account: toAccount(await accountOf(db, session), item.id),
          others: rest.filter((other) => other !== item),
        };
      }
      return { ended, session: null, others: rest };
    },
  };
}
