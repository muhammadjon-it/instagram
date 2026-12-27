// Next.js ин файлро дар браузер пеш аз ҳама иҷро мекунад.
// Браузер crypto.randomUUID-ро танҳо дар https ва localhost медиҳад. Бе ин дар http://<суроғаи Wi-Fi>
// паём, пост ва Story фиристода намешавад.
const randomUUID = () =>
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (char) => {
    const random = crypto.getRandomValues(new Uint8Array(1))[0]!;
    return (Number(char) ^ (random & (15 >> (Number(char) / 4)))).toString(16);
  });
crypto.randomUUID ??= randomUUID as Crypto["randomUUID"];

export {};
