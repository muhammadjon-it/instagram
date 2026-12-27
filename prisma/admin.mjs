// npm run admin              ҳисоби алоҳидаи «admin» дар базаи ҳамин компютер, парол дар терминал пурсида мешавад
// npm run admin -- --render  ҳамон кор дар базаи Render, суроғаи база низ пурсида мешавад
// Такрор кардан паролро иваз мекунад. Ҳеҷ чиз ба файл ё ба экран навишта намешавад.
import crypto from "node:crypto";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../server/src/services/password.js";
import { localDatabaseUrl } from "./local.mjs";

const USERNAME = "admin";
const MIN = 8;
const flags = process.argv.slice(2);
const fail = (text) => {
  console.error(text);
  process.exit(1);
};
if (flags.some((flag) => flag !== "--render"))
  fail("Тарзи истифода: npm run admin [-- --render]");

const input = createInterface({
  input: process.stdin,
  output: new Writable({ write: (chunk, encoding, done) => done() }),
  terminal: Boolean(process.stdin.isTTY),
});
const lines = input[Symbol.asyncIterator]();
async function ask(question) {
  process.stdout.write(`${question} (дида намешавад): `);
  const { value = "" } = await lines.next();
  console.log();
  return value;
}

const url = flags.length
  ? (await ask("External Database URL аз Render")).trim()
  : localDatabaseUrl();
if (!/^postgres(ql)?:\/\//.test(url)) fail("Суроға нодуруст аст");
const password = await ask(`Пароли нав барои ${USERNAME}, камаш ${MIN} аломат`);
if (password.length < MIN || password.length > 200)
  fail(`Парол бояд камаш ${MIN} аломат бошад`);
if (password !== (await ask("Паролро такрор кунед")))
  fail("Паролҳо якхела нестанд");
input.close();

const db = new PrismaClient({ datasources: { db: { url } } });
try {
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    // Танҳо як admin мемонад, дигарон корбари оддӣ мешаванд.
    await tx.account.updateMany({
      where: { role: "ADMIN", username: { not: USERNAME } },
      data: { role: "USER" },
    });
    const { id } = await tx.account.upsert({
      where: { username: USERNAME },
      update: { passwordHash, role: "ADMIN", state: "ACTIVE" },
      create: {
        username: USERNAME,
        // Почта надорад: суроғаи тасодуфӣ, ки ба он паём намеравад.
        email: `${crypto.randomUUID()}@admin.invalid`,
        emailVerified: false,
        passwordHash,
        role: "ADMIN",
        profile: { create: { displayName: "Admin" } },
      },
    });
    // Бо пароли пешина ворид шудагон мебароянд.
    await tx.session.deleteMany({ where: { accountId: id } });
  });
  console.log(`Тайёр. Дар сайт бо номи ${USERNAME} ва ҳамин парол дароед.`);
} finally {
  await db.$disconnect();
}
