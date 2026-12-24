import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createMailer } from "../src/mail/mailer.js";

const mail = { to: "ali@example.test", subject: "Рамз", text: "123456" };

test("[002-AC2] without SMTP the email is written to the outbox folder", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "outbox-"));
  await createMailer({ outbox: dir }).send(mail);
  const [file] = await readdir(dir);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, file))), mail);
  await rm(dir, { recursive: true });
});

test("[002-AC2] production does not start without SMTP", () => {
  assert.throws(() => createMailer({ nodeEnv: "production" }), /SMTP_URL/);
});

test("[002-AC2] email goes out through SMTP with the sender from settings", async (t) => {
  let received = "";
  const server = net.createServer((socket) => {
    let inData = false;
    socket.write("220 test\r\n");
    socket.on("data", (chunk) => {
      const text = chunk.toString();
      received += text;
      if (inData) {
        if (text.endsWith("\r\n.\r\n")) {
          inData = false;
          socket.write("250 ok\r\n");
        }
        return;
      }
      if (text.startsWith("DATA")) {
        inData = true;
        socket.write("354 go\r\n");
      } else if (text.startsWith("QUIT")) socket.end("221 bye\r\n");
      else socket.write("250 ok\r\n");
    });
    socket.on("error", () => {});
  });
  t.after(() => server.close());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const smtpUrl = `smtp://127.0.0.1:${server.address().port}`;
  await createMailer({ smtpUrl, from: "app@example.test" }).send(mail);
  assert.match(received, /MAIL FROM:<app@example\.test>/);
  assert.match(received, /RCPT TO:<ali@example\.test>/);
  assert.match(received, /123456/);
});

test("[002-AC7] silent mail server is given up after the timeout", async (t) => {
  const sockets = [];
  const server = net.createServer((socket) => sockets.push(socket));
  t.after(() => {
    for (const socket of sockets) socket.destroy();
    server.close();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const smtpUrl = `smtp://127.0.0.1:${server.address().port}`;
  await assert.rejects(
    createMailer({ smtpUrl, from: "a@a.test", timeout: 200 }).send(mail),
  );
});
