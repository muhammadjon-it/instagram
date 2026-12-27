// npm run admin -- <ном>            таъйини admin дар базаи ҳамин компютер
// npm run admin -- <ном> --remove   бекор кардан
// npm run admin -- <ном> --render   дар базаи Render: суроғаро терминал мепурсад ва ба ягон файл наменависад
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { PrismaClient } from "@prisma/client";
import { localDatabaseUrl } from "./local.mjs";

const [username, ...flags] = process.argv.slice(2);
const fail = (text) => {
  console.error(text);
  process.exit(1);
};
if (!username || flags.some((flag) => !["--remove", "--render"].includes(flag)))
  fail("Тарзи истифода: npm run admin -- <номи корбар> [--remove] [--render]");

async function askUrl() {
  const muted = new Writable({ write: (chunk, encoding, done) => done() });
  const lines = createInterface({
    input: process.stdin,
    output: muted,
    terminal: Boolean(process.stdin.isTTY),
  });
  process.stdout.write("External Database URL аз Render (дида намешавад): ");
  const answer = await new Promise((resolve) => lines.once("line", resolve));
  lines.close();
  console.log();
  return answer.trim();
}

const url = flags.includes("--render") ? await askUrl() : localDatabaseUrl();
if (!/^postgres(ql)?:\/\//.test(url)) fail("Суроға нодуруст аст");
const db = new PrismaClient({ datasources: { db: { url } } });
try {
  const row = await db.account.findUnique({
    where: { username: username.toLowerCase() },
  });
  if (!row) fail(`Ҳисоби ${username} нест`);
  const remove = flags.includes("--remove");
  // Пароли аккаунтҳои санҷишӣ дар GitHub кушода аст.
  if (!remove && /^(demo_|mock_)/.test(row.id))
    fail(`${row.username} аккаунти санҷишӣ аст ва admin шуда наметавонад`);
  await db.account.update({
    where: { id: row.id },
    data: { role: remove ? "USER" : "ADMIN" },
  });
  console.log(
    remove
      ? `${row.username} дигар admin нест`
      : `${row.username} акнун admin аст: /admin`,
  );
} finally {
  await db.$disconnect();
}
