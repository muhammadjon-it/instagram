// Занг байни ду Chrome бо микрофон ва камераи сохта (R-112, R-113, R-132).
import { expect, test } from "@playwright/test";
import { chatUrl, close, db, list, log, pair, say } from "./chats.js";
import { button } from "./posts.js";

test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  },
});
test.afterAll(() => db.$disconnect());

let world;
test.beforeEach(async ({ browser }) => {
  world = await pair(browser);
  await say(world.two, world.id, "салом");
  await world.one.goto(chatUrl(world.id));
  // Дар ҳар саҳифа, на танҳо дар Direct.
  await world.two.goto("/explore");
  await expect(world.two.getByRole("navigation").first()).toBeVisible();
});
test.afterEach(() => close(world.one, world.two));

const box = (page, name) =>
  page.getByRole("dialog", { name: `Call with ${name}` });
async function connect(kind = "Audio call") {
  const { one, two } = world;
  await button(one, kind).click();
  await button(box(two, "Amina"), "Accept").click();
  for (const [page, name] of [
    [one, "Bobur"],
    [two, "Amina"],
  ])
    await expect(box(page, name).getByRole("timer")).toBeVisible({
      timeout: 15_000,
    });
}
// Садо дар ҳақиқат меояд: байтҳои аудио зиёд мешаванд.
const hears = (page) =>
  page.evaluate(() => {
    const { srcObject, paused } = document.querySelector("[data-call-sound]");
    const [track] = srcObject.getAudioTracks();
    return !paused && track.readyState === "live" && !track.muted;
  });

test("[014-AC12] [014-AC13] ring on any page, talk, mute, end; the line stays in the chat", async () => {
  const { one, two } = world;
  await connect();
  await expect.poll(() => hears(one)).toBe(true);
  await expect.poll(() => hears(two)).toBe(true);
  await button(box(one, "Bobur"), "Mute microphone").click();
  await expect(button(box(one, "Bobur"), "Unmute microphone")).toBeVisible();
  // Гузаштан ба саҳифаи дигар зангро қатъ намекунад.
  await one
    .getByRole("navigation", { name: "Main menu" })
    .getByRole("link", { name: "Home" })
    .click();
  await expect(box(one, "Bobur").getByRole("timer")).toBeVisible();
  await button(box(one, "Bobur"), "End call").click();
  await expect(box(one, "Bobur")).toHaveCount(0);
  await expect(box(two, "Amina")).toContainText("Call ended");
  await one.goto(chatUrl(world.id));
  await expect(log(one)).toContainText(/Audio call · 0:\d\d/);
});

test("[014-AC12] [014-AC14] decline, and the caller sees it", async () => {
  const { one, two } = world;
  await button(one, "Audio call").click();
  await expect(box(two, "Amina").getByRole("alert")).toHaveText(
    "Amina is calling",
  );
  await button(box(two, "Amina"), "Decline").click();
  await expect(box(two, "Amina")).toHaveCount(0);
  await expect(box(one, "Bobur")).toContainText("Call declined");
  await expect(button(box(one, "Bobur"), "Call again")).toBeVisible();
  await expect(log(one)).toContainText("Audio call declined");
});

test("[014-AC14] a cancelled call is a missed one", async () => {
  const { one, two } = world;
  await button(one, "Audio call").click();
  await expect(box(two, "Amina")).toBeVisible();
  await button(box(one, "Bobur"), "End call").click();
  await expect(box(two, "Amina")).toHaveCount(0);
  await two.goto("/direct");
  await expect(list(two)).toContainText("Missed audio call");
});

test("[014-AC16] video: both pictures, camera off and on", async () => {
  const { one, two } = world;
  await connect("Video call");
  const theirs = box(one, "Bobur").getByLabel("Bobur's video");
  await expect(theirs).toBeVisible();
  await expect
    .poll(() => theirs.evaluate((video) => video.videoWidth))
    .toBeGreaterThan(0);
  await expect(box(one, "Bobur").getByLabel("Your video")).toBeVisible();
  await button(box(two, "Amina"), "Turn camera off").click();
  await expect(theirs).toHaveCount(0);
  await button(box(two, "Amina"), "Turn camera on").click();
  await expect(theirs).toBeVisible();
});

test("[014-AC16] without a camera the video call goes on with sound", async () => {
  const { one, two } = world;
  await two.evaluate(() => {
    const media = navigator.mediaDevices;
    const real = media.getUserMedia.bind(media);
    media.getUserMedia = (wish) =>
      wish.video
        ? Promise.reject(new DOMException("x", "NotFoundError"))
        : real(wish);
  });
  await connect("Video call");
  await expect(box(two, "Amina")).toContainText("The camera is not available");
  await expect(box(two, "Amina").getByLabel("Amina's video")).toBeVisible();
  await expect.poll(() => hears(one)).toBe(true);
});

test("[014-AC17] no microphone: the call does not start and says why", async () => {
  const { one, two } = world;
  for (const [name, text] of [
    ["NotAllowedError", "The microphone is not allowed"],
    ["NotFoundError", "No microphone found"],
  ]) {
    await one.evaluate((error) => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException("x", error));
    }, name);
    await button(one, "Audio call").click();
    await expect(box(one, "Bobur")).toContainText(text);
    await button(box(one, "Bobur"), "Close").click();
  }
  await expect(box(two, "Amina")).toHaveCount(0);
});

test("[014-AC18] the network drops and comes back, then stays away", async () => {
  test.setTimeout(90_000);
  const { one, two } = world;
  await connect();
  await two.context().setOffline(true);
  await two.waitForTimeout(2000);
  await two.context().setOffline(false);
  await expect(box(two, "Amina").getByRole("timer")).toBeVisible({
    timeout: 20_000,
  });
  await expect(box(one, "Bobur").getByRole("timer")).toBeVisible();
  await two.context().setOffline(true);
  await expect(box(one, "Bobur")).toContainText("Couldn't reconnect", {
    timeout: 40_000,
  });
  await expect(button(box(one, "Bobur"), "Call again")).toBeVisible();
});

test("[014-AC19] accepted in one window, the other one closes", async () => {
  const { one, two } = world;
  const second = await two.context().newPage();
  await second.goto("/direct");
  await button(one, "Audio call").click();
  await expect(box(second, "Amina")).toBeVisible();
  await button(box(two, "Amina"), "Accept").click();
  await expect(box(second, "Amina")).toHaveCount(0);
  await expect(box(two, "Amina").getByRole("timer")).toBeVisible({
    timeout: 15_000,
  });
});

test("[014-AC20] the call window fits 360 px and works from the keyboard", async () => {
  const { one, two } = world;
  await two.setViewportSize({ width: 360, height: 640 });
  await button(one, "Video call").click();
  const accept = button(box(two, "Amina"), "Accept");
  await expect(accept).toBeInViewport();
  await accept.focus();
  await two.keyboard.press("Enter");
  await expect(box(two, "Amina").getByRole("timer")).toBeVisible({
    timeout: 15_000,
  });
  const end = button(box(two, "Amina"), "End call");
  await expect(end).toBeInViewport();
  const size = await end.boundingBox();
  expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
  if (process.env.EVIDENCE)
    await two.screenshot({
      path: "changes/014-groups-calls/evidence/014-AC20-call-360.png",
    });
  await end.focus();
  await two.keyboard.press("Enter");
  await expect(box(two, "Amina")).toHaveCount(0);
});
