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
