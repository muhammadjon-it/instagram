// Нусхаи базаи ҳамин компютер ва файлҳо ба базаи Render (docs/deploy.md). Базаи компютер танҳо хонда мешавад.
// Суроғаро корбар дар терминал мегузорад: он ба ягон файл навишта намешавад.
import { spawn } from "node:child_process";
import { access, open } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { PrismaClient } from "@prisma/client";

const PART = 1024 * 1024;
const BIN = process.env.PG_BIN || "C:/Program Files/PostgreSQL/18/bin";
// Сессияҳо, рамзҳо ва ҳисобкунакҳо танҳо ба ҳамин компютер тааллуқ доранд.
const SKIP = [
  "Session",
  "AuthTicket",
  "EmailChallenge",
  "LoginThrottle",
  "SmsSend",
  "IdempotencyRecord",
  "StoredFile",
];

async function ask(question) {
  const muted = new Writable({ write: (chunk, encoding, done) => done() });
  const lines = createInterface({
    input: process.stdin,
    output: muted,
    terminal: Boolean(process.stdin.isTTY),
  });
  process.stdout.write(question);
  const answer = await new Promise((resolve) => lines.once("line", resolve));
  lines.close();
  console.log();
  return answer.trim();
}

const isLocal = (url) => ["localhost", "127.0.0.1"].includes(url.hostname);
const pgEnv = (url) => ({
  ...process.env,
  PGHOST: url.hostname,
  PGPORT: url.port || "5432",
  PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password),
  PGDATABASE: url.pathname.slice(1),
  PGSSLMODE: isLocal(url) ? "disable" : "require",
  PGCLIENTENCODING: "UTF8",
});
const done = (child, name) =>
  new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) =>
      code ? reject(new Error(`${name}: ${code}`)) : resolve(),
    );
  });

async function copyTables(source, target) {
  const dump = spawn(
    path.join(BIN, "pg_dump"),
    [
      "--clean",
      "--if-exists",
      "--no-owner",
      "--no-privileges",
      "--schema=public",
      ...SKIP.map((name) => `--exclude-table-data=public."${name}"`),
    ],
    { env: pgEnv(source), stdio: ["ignore", "pipe", "inherit"] },
  );
  const lines = createInterface({ input: dump.stdout, crlfDelay: Infinity });
  const dumped = done(dump, "pg_dump");
  let sql = "";
  // Худи schema public дар Render аст, онро нест кардан мумкин нест.
  for await (const line of lines)
    if (!/^(DROP SCHEMA|CREATE SCHEMA|COMMENT ON SCHEMA)\b/.test(line))
      sql += `${line}\n`;
  await dumped;
  // Як амал: агар хато шавад, базаи Render чӣ тавре ки буд, мемонад.
  const load = spawn(
    path.join(BIN, "psql"),
    ["--quiet", "--single-transaction", "--set=ON_ERROR_STOP=1", "--no-psqlrc"],
    { env: pgEnv(target), stdio: ["pipe", "ignore", "inherit"] },
  );
  load.stdin.on("error", () => {});
  load.stdin.end(sql);
  await done(load, "psql");
}

async function copyFiles(from, to, root) {
  const rows = await from.media.findMany({
    select: { objectKey: true, displayKey: true, posterKey: true },
  });
  const keys = [
    ...new Set(rows.flatMap((row) => Object.values(row)).filter(Boolean)),
  ];
  let sent = 0;
  let missing = 0;
  let bytes = 0;
  for (const key of keys) {
    const file = path.resolve(root, key);
    if (
      !(await access(file).then(
        () => true,
        () => false,
      ))
    ) {
      missing += 1;
      continue;
    }
    const handle = await open(file, "r");
    try {
      const { size } = await handle.stat();
      const parts = Math.ceil(size / PART);
      const ready = await to.storedFile.count({ where: { key } });
      if (ready !== parts) {
        await to.storedFile.deleteMany({ where: { key } });
        for (let part = 0; part < parts; part += 1) {
          const buffer = Buffer.alloc(Math.min(PART, size - part * PART));
          await handle.read(buffer, 0, buffer.length, part * PART);
          await to.storedFile.create({ data: { key, part, bytes: buffer } });
        }
        bytes += size;
      }
      sent += 1;
    } finally {
      await handle.close();
    }
    if (sent % 20 === 0)
      console.log(
        `Файлҳо: ${sent} аз ${keys.length}, ${Math.round(bytes / PART)} МБ`,
      );
  }
  console.log(
    `Файлҳо тайёр: ${sent}, ${Math.round(bytes / PART)} МБ. Дар компютер набуд: ${missing}`,
  );
}

const source = new URL(process.env.DATABASE_URL);
if (!isLocal(source))
  throw new Error("DATABASE_URL бояд базаи ҳамин компютер бошад");
const answer = await ask(
  "External Database URL-ро гузоред ва Enter пахш кунед (дар экран наменамояд): ",
);
if (!URL.canParse(answer) || !/^postgres(ql)?:$/.test(new URL(answer).protocol))
  throw new Error("Суроға бояд бо postgresql:// сар шавад");
const target = new URL(answer);
if (target.host === source.host && target.pathname === source.pathname)
  throw new Error("Ин худи базаи компютер аст");
if (!isLocal(target)) target.searchParams.set("sslmode", "require");

const from = new PrismaClient();
const to = new PrismaClient({ datasourceUrl: target.href });
try {
  const ids = async (db) =>
    (await db.account.findMany({ select: { id: true } })).map((row) => row.id);
  const own = new Set(await ids(from));
  const there = await to.account.findMany({
    select: { id: true, username: true, _count: { select: { posts: true } } },
  });
  const foreign = there.filter(({ id }) => !own.has(id));
  if (foreign.length) {
    console.log(
      "Дар Render аккаунтҳои дигар ҳастанд, онҳо бо постҳояшон НЕСТ мешаванд:",
    );
    for (const { username, _count } of foreign)
      console.log(`  ${username}, постҳо: ${_count.posts}`);
    if ((await ask("Розӣ бошед, ha нависед ва Enter: ")).toLowerCase() !== "ha")
      throw new Error("Ҳеҷ чиз иваз нашуд");
  }
  if (there.length && !foreign.length)
    console.log("Ҷадвалҳо аллакай ҳастанд, танҳо файлҳои боқимонда мераванд.");
  else {
    await copyTables(source, target);
    await to.$disconnect();
    console.log(`Ҷадвалҳо тайёр: ${(await ids(to)).length} аккаунт`);
  }
  await copyFiles(from, to, process.env.MEDIA_ROOT || "./var/media");
} finally {
  await from.$disconnect();
  await to.$disconnect();
}
