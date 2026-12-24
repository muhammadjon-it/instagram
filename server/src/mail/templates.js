const signup = {
  tg: (code) => ({
    subject: "Рамзи тасдиқи Instagram",
    text: `Рамзи шумо: ${code}\n\nОн 10 дақиқа эътибор дорад. Агар шумо онро напурсида бошед, ин паёмро нодида гиред.`,
  }),
  ru: (code) => ({
    subject: "Код подтверждения Instagram",
    text: `Ваш код: ${code}\n\nОн действует 10 минут. Если вы его не запрашивали, просто не отвечайте на это письмо.`,
  }),
  en: (code) => ({
    subject: "Instagram confirmation code",
    text: `Your code: ${code}\n\nIt is valid for 10 minutes. If you did not ask for it, ignore this email.`,
  }),
};

export const signupMail = (language, code) => signup[language](code);

const ignore = {
  tg: "Рамз 10 дақиқа эътибор дорад. Онро ба касе нагӯед. Агар шумо онро напурсида бошед, ин паёмро нодида гиред.",
  ru: "Код действует 10 минут. Никому его не сообщайте. Если вы его не запрашивали, просто не отвечайте на это письмо.",
  en: "The code is valid for 10 minutes. Do not share it. If you did not ask for it, ignore this email.",
};
const subjects = {
  recovery: {
    tg: "Барқарорсозии пароли Instagram",
    ru: "Восстановление пароля Instagram",
    en: "Reset your Instagram password",
  },
  login: {
    tg: "Рамзи вуруд ба Instagram",
    ru: "Код для входа в Instagram",
    en: "Your Instagram login code",
  },
  setup: {
    tg: "Фаъол кардани қадами дуюм дар Instagram",
    ru: "Включение двухфакторной защиты Instagram",
    en: "Turn on Instagram two-factor authentication",
  },
};
const yourCode = { tg: "Рамзи шумо", ru: "Ваш код", en: "Your code" };

const codeMail = (kind) => (language, code) => {
  const lang = Object.hasOwn(yourCode, language ?? "") ? language : "tg";
  return {
    subject: subjects[kind][lang],
    text: `${yourCode[lang]}: ${code}\n\n${ignore[lang]}`,
  };
};
export const recoveryMail = codeMail("recovery");
export const loginMail = codeMail("login");
export const setupMail = codeMail("setup");

// ali@example.test -> a***@example.test
export const maskEmail = (email) => email.replace(/^(.).*(?=@)/, "$1***");
