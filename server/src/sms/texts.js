// То 70 аломат: матни кириллӣ дар як SMS танҳо ҳамин қадар ҷой мегирад.
const texts = {
  tg: (code) => `Рамзи тасдиқ: ${code}. Онро ба касе нагӯед.`,
  ru: (code) => `Код подтверждения: ${code}. Никому его не сообщайте.`,
  en: (code) => `Confirmation code: ${code}. Do not share it.`,
};

export const codeText = (language, code) => texts[language](code);
