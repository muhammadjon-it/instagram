// npm run seed — маълумоти санҷишӣ. npm run seed:clear — танҳо онро нест мекунад.
import { existsSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { loadConfig } from "../../server/src/config.js";
import { hashPassword } from "../../server/src/services/password.js";
import { owner } from "./accounts.mjs";
import { assertLocal, clearMock, insertMock, storeFiles } from "./apply.mjs";
import { buildMock } from "./build.mjs";
import { downloadFiles, FOLDER, writeCredits } from "./files.mjs";

// Пароли ҳамаи аккаунтҳои санҷишӣ, мисли ali ва vali. Танҳо барои базаи локалӣ.
const PASSWORD = "sanjish-2026";

assertLocal(process.env);
const { mediaRoot, origins } = loadConfig();
const db = new PrismaClient();
try {
  if (process.argv[2] === "clear") {
    console.log("Нест шуд:", await clearMock(db, mediaRoot));
  } else {
    if (!existsSync(path.join(FOLDER, "CREDITS.md"))) await writeCredits();
    await downloadFiles();
    const me = await db.account.findUnique({
      where: { username: owner.username },
      select: {
        id: true,
        posts: {
          where: { state: "PUBLISHED", publishedAt: { not: null } },
          select: { id: true, publishedAt: true },
        },
      },
    });
    const rows = buildMock({
      now: new Date(),
      passwordHash: await hashPassword(PASSWORD),
      files: await storeFiles(mediaRoot),
      me,
      origin: origins[0],
    });
    console.log("Илова шуд:", await insertMock(db, rows));
  }
} finally {
  await db.$disconnect();
}
