import { signupMail } from "../mail/templates.js";
import { appError, invalid } from "../utils/errors.js";
import { emailError } from "./authRules.js";
import { createChallengeService } from "./challenges.js";

const PURPOSE = "EMAIL";

// Почта банд аст ё не: пеш аз фиристодан ва баъди рамз.
async function requireFree(db, email) {
  if (await db.account.findUnique({ where: { email }, select: { id: true } }))
    throw appError(409, "VALIDATION_FAILED", { email: { code: "TAKEN" } });
}

// Ҳисоби бо SMS сохташуда баъд почта илова мекунад ва онро бо рамз тасдиқ мекунад (R-283). Паролро controller месанҷад.
export function createEmailConfirmService(ctx) {
  const { db } = ctx;
  const challenges = createChallengeService(ctx);
  const send = (account, email, token, renew = false) =>
    challenges.issue({
      purpose: PURPOSE,
      token,
      email,
      payload: { accountId: account.id },
      renew,
      mail: (code) => signupMail(account.profile?.language ?? "tg", code),
    });
  const requirePending = async (accountId) => {
    const account = await db.account.findUniqueOrThrow({
      where: { id: accountId },
      include: { profile: true },
    });
    if (account.emailVerified) throw appError(409, "CONFLICT");
    return account;
  };

  return {
    async start(accountId, value, token) {
      const account = await requirePending(accountId);
      const code = emailError(value);
      if (code) throw invalid("email", code);
      const email = value.trim().toLowerCase();
      await requireFree(db, email);
      return send(account, email, token);
    },

    async resend(accountId, token) {
      const account = await requirePending(accountId);
      const row = await challenges.find(PURPOSE, token);
      if (row?.payload.accountId !== accountId)
        throw appError(400, "CODE_EXPIRED");
      return send(account, row.email, token, true);
    },

    confirm: (accountId, token, code) =>
      challenges.confirm({
        purpose: PURPOSE,
        token,
        code,
        async onSuccess(tx, row) {
          if (row.payload.accountId !== accountId)
            throw appError(400, "CODE_EXPIRED");
          await requireFree(tx, row.email);
          await tx.account.update({
            where: { id: accountId },
            data: { email: row.email, emailVerified: true },
          });
          return { email: row.email };
        },
      }),
  };
}
