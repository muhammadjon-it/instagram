import { signupMail } from "../mail/templates.js";
import { appError } from "../utils/errors.js";
import { createAccountService } from "./account.js";
import { checkSignup, LANGUAGES } from "./authRules.js";
import { createSmsDelivery } from "../sms/deliver.js";
import { codeText } from "../sms/texts.js";
import { createChallengeService } from "./challenges.js";
import { hashPassword } from "./password.js";
import { createSession } from "./sessions.js";

const PURPOSE = "SIGNUP";

// Меҳмон забонро дар қадами рамз низ иваз карда метавонад.
const withLanguage = (payload, language) =>
  LANGUAGES.includes(language) ? { ...payload, language } : payload;

const isSms = (form) => form.channel === "SMS";

// Форма ё почта дорад, ё рақам.
async function requireFree(db, { username, email, phone }) {
  const [name, mail, number] = await Promise.all([
    db.account.findUnique({ where: { username }, select: { id: true } }),
    email && db.account.findUnique({ where: { email }, select: { id: true } }),
    phone && db.account.findUnique({ where: { phone }, select: { id: true } }),
  ]);
  if (name || mail || number)
    throw appError(409, "VALIDATION_FAILED", {
      ...(mail ? { email: { code: "TAKEN" } } : {}),
      ...(name ? { username: { code: "TAKEN" } } : {}),
      ...(number ? { phone: { code: "TAKEN" } } : {}),
    });
}

// Аккаунт танҳо баъди рамзи дуруст сохта мешавад. То он вақт форма дар EmailChallenge меистад.
// Барои SMS калиди он (сутуни email) рақами телефон аст.
export function createSignupService({ db, mailer, sms, address, now, logger }) {
  const challenges = createChallengeService({ db, mailer, now, logger });
  const deliver = createSmsDelivery({ db, sms, now, address, logger });

  async function send(input) {
    const { language } = input.payload;
    if (!isSms(input.payload))
      return challenges.issue({
        purpose: PURPOSE,
        mail: (code) => signupMail(language, code),
        ...input,
      });
    const { email: phone, ...sent } = await challenges.issue({
      purpose: PURPOSE,
      digits: 4,
      deliver: (code) => deliver(input.email, codeText(language, code)),
      ...input,
    });
    return { ...sent, phone };
  }

  return {
    async start(input, token) {
      const { value, fieldErrors } = checkSignup(input, now());
      if (fieldErrors) {
        const taken = Object.values(fieldErrors).every(
          ({ code }) => code === "TAKEN",
        );
        throw appError(taken ? 409 : 400, "VALIDATION_FAILED", fieldErrors);
      }
      await requireFree(db, value);
      const { email, phone, password, ...rest } = value;
      const payload = { ...rest, passwordHash: await hashPassword(password) };
      return send({ token, email: phone ?? email, payload });
    },

    async resend(token, language) {
      const row = await challenges.find(PURPOSE, token);
      if (!row) throw appError(400, "CODE_EXPIRED");
      const { email } = row;
      const payload = withLanguage(row.payload, language);
      return send({ token, email, payload, renew: true });
    },

    // checkRoom: пеш аз сохтани аккаунт, дохили транзаксия. Хатои он рамзро намесӯзонад.
    async verify({ token, code, language, userAgent, checkRoom }) {
      let form;
      try {
        return await challenges.confirm({
          purpose: PURPOSE,
          token,
          code,
          async onSuccess(tx, row) {
            form = {
              ...withLanguage(row.payload, language),
              ...(isSms(row.payload)
                ? { phone: row.email }
                : { email: row.email }),
            };
            await checkRoom?.();
            await requireFree(tx, form);
            const account = await createAccountService(tx).create(form);
            const session = await createSession(tx, {
              accountId: account.id,
              userAgent,
              now: now(),
            });
            return { account, session };
          },
        });
      } catch (error) {
        // Ном дар ҳамин лаҳза аз ҷониби каси дигар банд шуд.
        if (error.code === "P2002" && form) await requireFree(db, form);
        throw error;
      }
    },
  };
}
