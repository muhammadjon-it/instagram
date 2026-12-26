import { networkInterfaces } from "node:os";
import mediasoup from "mediasoup";

const CODECS = [
  { kind: "audio", mimeType: "audio/opus", clockRate: 48000, channels: 2 },
  { kind: "video", mimeType: "video/VP8", clockRate: 90000 },
];

// Сервери видео (SFU). Танҳо як порт кушода мешавад: UDP ва, агар он баста бошад, TCP (D14).
// Равандаш бо эфири якум сар мешавад: бе эфир ҳеҷ хотира намегирад.
export function createWorker({ ip, port, logger, onDied }) {
  let starting = null;

  // LIVE_IP холӣ: танҳо ҳамин компютер. Вагарна суроғае, ки телефонҳо мебинанд.
  const local = new Set(
    Object.values(networkInterfaces())
      .flat()
      .map((row) => row.address),
  );
  const listen = local.has(ip)
    ? { ip, port }
    : { ip: "0.0.0.0", announcedAddress: ip, port };

  async function start() {
    const worker = await mediasoup.createWorker({ logLevel: "error" });
    const server = await worker.createWebRtcServer({
      listenInfos: [
        { protocol: "udp", ...listen },
        { protocol: "tcp", ...listen },
      ],
    });
    worker.on("died", (error) => {
      logger.error("live.worker_died", { errorName: error?.name });
      starting = null;
      onDied();
    });
    return { worker, server };
  }
  const get = () =>
    (starting ??= start().catch((error) => {
      starting = null;
      throw error;
    }));

  return {
    createRouter: async () =>
      (await get()).worker.createRouter({ mediaCodecs: CODECS }),
    createTransport: async (router) =>
      router.createWebRtcTransport({
        webRtcServer: (await get()).server,
        enableUdp: true,
        enableTcp: true,
        preferUdp: true,
        initialAvailableOutgoingBitrate: 1_000_000,
      }),
    async close() {
      const ready = starting;
      starting = null;
      (await ready?.catch(() => null))?.worker.close();
    },
  };
}
