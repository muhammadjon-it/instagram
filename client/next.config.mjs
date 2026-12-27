// Дархостҳои /api-ро client/server.mjs ба сервери API мефиристад.
export default {
  turbopack: { root: import.meta.dirname },
  // Нишони Next.js ҳангоми кор тугмаи «Бештар»-ро мепӯшонд. Хатоҳо бе он ҳам нишон дода мешаванд.
  devIndicators: false,
  // Телефонҳои ҳамин Wi-Fi: суроғаи ин компютер. Агар Wi-Fi иваз шавад, инро низ иваз кунед.
  allowedDevOrigins: ["172.20.10.2"],
};
