import { fileURLToPath } from "node:url";

// Оҳангҳои худи лоиҳа: файлҳои оддӣ, ки веб онҳоро аз /library медиҳад (ADR-0041).
const DIR = new URL("../../../client/public/library/", import.meta.url);
export const libraryPath = (file) => fileURLToPath(new URL(file, DIR));
