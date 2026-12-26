import { recoveryMail } from "../mail/templates.js";
import { createSmsDelivery } from "../sms/deliver.js";
import { codeText } from "../sms/texts.js";
import { AppError, appError, invalid, tooMany } from "../utils/errors.js";
import { canEnter, lockAccount } from "./accountState.js";
import { LANGUAGES, passwordError } from "./authRules.js";
import { createChallengeService } from "./challenges.js";
import { readLogin } from "./loginName.js";
import { hashPassword } from "./password.js";
import { endSessions } from "./sessions.js";
import { createThrottle } from "./throttle.js";
import { createTickets } from "./tickets.js";

const PURPOSE = "RECOVERY";

// «Паролро фаромӯш кардам» (R-021). Ҳисоби вуҷуднадошта ҳамон ҷавобро мегирад,
// сатраш қалбакӣ аст ва паём намеравад.
export function createRecoveryService(ctx) {
  const { db, now, address } = ctx;
  const throttle = createThrottle({ db, now });
  const tickets = createTickets({ now });
  const challenges = createChallengeService(ctx);
  const deliver = createSmsDelivery(ctx);
  // Рақам ҳисоби худро дорад: вагарна манъ нишон медод, ки рақам аз они кадом ном аст.
  const keyOf = ({ accountId, login }) =>
    `recovery:${(readLogin(login).phone ? null : accountId) ?? login}`;

  async function send({ login, language, token, renew }) {
    const { phone, where } = readLogin(login);
    const row = await db.account.findFirst({
      // Рақам навишта шуд: танҳо соҳиби рақам, бо SMS.
      where: phone ? { phone } : where,
      include: { profile: true },
    });
    const account = canEnter(row, now()) ? row : null;
    const payload = { accountId: account?.id ?? null, login };
    await throttle.check(keyOf(payload), address);
    const lang =
      account?.profile?.language ??
      (LANGUAGES.includes(language) ? language : "tg");
    // Калиди 60 сония матни навиштаи меҳмон аст, на почта: вагарна ҷавоб пайванди ном ва почтаро фош мекард.
    const sent = await challenges.issue({
      purpose: PURPOSE,
      token,
      email: login,
      ...(phone && {
        digits: 4,
        deliver: (code) =>
          deliver(phone, codeText(lang, code), { real: Boolean(account) }),
      }),
      // Ҳисоби бо SMS сохташуда шояд почта надорад (R-283).
      to: account?.emailVerified ? account.email : null,
      payload,
      renew,
      mail: (code) => recoveryMail(lang, code),
    });
    return { token: sent.token, resendInSeconds: sent.resendInSeconds };
  }

  return {
    start({ login, language, token }) {
      if (typeof login !== "string" || !login.trim())
        throw invalid("login", "REQUIRED");
      if (login.trim().length > 254) throw invalid("login", "TOO_LONG");
      return send({ login: readLogin(login).key, language, token });
    },

    async resend({ language, token }) {
      const row = await challenges.find(PURPOSE, token);
      if (!row) throw appError(400, "CODE_EXPIRED");
      return send({ login: row.payload.login, language, token, renew: true });
    },

    // Рамзи дуруст чиптаи RESET медиҳад: пароли навро як бор дар 10 дақиқа гузоштан мумкин аст.
    async verify({ code, token }) {
      const row = await challenges.find(PURPOSE, token);
      if (!row) throw appError(400, "CODE_EXPIRED");
      const key = keyOf(row.payload);
      const blockedFor = await throttle.count(key, address);
      let ticket;
      try {
        ticket = await challenges.confirm({
          purpose: PURPOSE,
          token,
          code,
          onSuccess(tx, { payload }) {
            if (!payload.accountId) throw appError(400, "CODE_INVALID");
            return tickets.open(tx, {
              purpose: "RESET",
              accountId: payload.accountId,
            });
          },
        });
      } catch (error) {
        if (blockedFor && error instanceof AppError)
          throw tooMany("TOO_MANY_ATTEMPTS", blockedFor);
        throw error;
      }
      await throttle.reset(key, address);
      return ticket;
    },

    async setPassword({ password, ticketToken }) {
      const ticket = await tickets.require(db, "RESET", ticketToken);
      const { accountId } = ticket;
      const { username, email, phone } = await db.account.findUniqueOrThrow({
        where: { id: accountId },
      });
      const problem = passwordError(password, username);
      if (problem) throw invalid("password", problem);
      const passwordHash = await hashPassword(password);
      return db.$transaction(async (tx) => {
        const row = await lockAccount(tx, accountId);
        if (!canEnter(row, now())) throw appError(401, "TICKET_EXPIRED");
        await tickets.use(tx, ticket);
        await tx.account.update({
          where: { id: accountId },
          data: { passwordHash },
        });
        await tx.authTicket.deleteMany({ where: { accountId } });
        // Танҳо манъи вуруд бардошта мешавад, ҳисоби хатоҳои 2FA мемонад.
        await throttle.clear(
          [username, email, phone ?? username].map(
            (name) => readLogin(name).key,
          ),
          tx,
        );
        return endSessions(tx, accountId);
      });
    },
  };
}
