---
status: draft
change: "004"
---

# 004 — Evidence

`integration/` бо PostgreSQL-и воқеӣ, `e2e/` дар Chrome бо build-и пурра ва базаи алоҳида, `posts-client.test.js` функсияҳои хурди браузерро месанҷад.

| AC | Status | Evidence |
|---|---|---|
| 004-AC1 | ✅ | `e2e/004-create.spec.js`, `e2e/004-create-details.spec.js`; скриншот: `evidence/004-create-crop-1280.png` |
| 004-AC2 | ✅ | `integration/004-transport.test.js`, `e2e/004-create.spec.js`, `e2e/004-create-details.spec.js` |
| 004-AC3 | ✅ | `integration/004-posts.test.js`, `e2e/004-create.spec.js`, `e2e/004-create-details.spec.js` |
| 004-AC4 | ✅ | `integration/004-posts.test.js`, `e2e/004-create.spec.js`, `e2e/004-gestures.spec.js` |
| 004-AC5 | ✅ | `integration/004-crop.test.js`, `integration/004-posts.test.js`, `e2e/004-create.spec.js`, `e2e/004-gestures.spec.js`, `posts-client.test.js`, `e2e/004-create-details.spec.js`; скриншот: `evidence/004-create-crop-1280.png` |
| 004-AC6 | ✅ | `integration/004-posts.test.js`, `e2e/004-create.spec.js`, `posts-client.test.js` |
| 004-AC7 | ✅ | `e2e/004-create.spec.js`, `e2e/004-gestures.spec.js`, `e2e/004-create-details.spec.js` |
| 004-AC8 | ✅ | `e2e/004-create.spec.js`, `e2e/004-create-details.spec.js`; скриншот: `evidence/004-create-published-1280.png` |
| 004-AC9 | ✅ | `integration/004-transport.test.js`, `e2e/004-create.spec.js`, `e2e/004-create-details.spec.js` |
| 004-AC10 | ✅ | `integration/004-posts.test.js`, `e2e/004-create.spec.js`, `e2e/004-create-details.spec.js`; скриншот: `evidence/004-pending-1280.png` |
| 004-AC11 | ✅ | `integration/004-posts.test.js`, `e2e/004-create.spec.js`; скриншот: `evidence/004-pending-1280.png` |
| 004-AC12 | ✅ | `integration/004-posts.test.js`, `e2e/004-create.spec.js`, `e2e/004-gestures.spec.js` |
| 004-AC13 | ✅ | `integration/004-posts.test.js`, `e2e/004-post.spec.js` |
| 004-AC14 | ✅ | `integration/004-posts.test.js`, `e2e/004-post.spec.js`, `e2e/004-reading.spec.js` |
| 004-AC15 | ✅ | `integration/004-posts.test.js` |
| 004-AC16 | ✅ | `integration/004-feed.test.js`, `e2e/004-create.spec.js`, `e2e/004-post.spec.js`; скриншот: `evidence/004-feed-1280.png` |
| 004-AC17 | ✅ | `integration/004-feed.test.js`, `e2e/004-post.spec.js` |
| 004-AC18 | ✅ | `integration/004-feed.test.js`, `e2e/004-post.spec.js` |
| 004-AC19 | ✅ | `e2e/004-post.spec.js`, `e2e/004-reading.spec.js` |
| 004-AC20 | ✅ | `e2e/004-post.spec.js` |
| 004-AC21 | ✅ | `e2e/004-post.spec.js`, `e2e/004-reading.spec.js` |
| 004-AC22 | ✅ | `integration/004-feed.test.js`, `e2e/004-post.spec.js` |
| 004-AC23 | ✅ | `e2e/004-gestures.spec.js`, `e2e/004-post.spec.js`, `posts-client.test.js` |
| 004-AC24 | ✅ | `e2e/004-post.spec.js`, `e2e/004-reading.spec.js` |
| 004-AC25 | ✅ | `e2e/004-gestures.spec.js`, `e2e/004-post.spec.js`, `e2e/004-reading.spec.js`; скриншот: `evidence/004-feed-1280.png` |
| 004-AC26 | ✅ | `e2e/004-post.spec.js`, `posts-client.test.js`; скриншот: `evidence/004-feed-1280.png` |
| 004-AC27 | ✅ | `e2e/004-post.spec.js`; скриншот: `evidence/004-post-1280.png` |
| 004-AC28 | ✅ | `integration/004-feed.test.js`, `integration/004-posts.test.js`, `e2e/004-post.spec.js`, `e2e/004-create-details.spec.js`, `e2e/004-reading.spec.js` |
| 004-AC29 | ✅ | `e2e/004-gestures.spec.js`, `e2e/004-post.spec.js`, `e2e/004-reading.spec.js` |
| 004-AC30 | ✅ | `integration/004-transport.test.js`, `e2e/004-gestures.spec.js`, `e2e/004-post.spec.js`, `e2e/004-reading.spec.js`; скриншот: `evidence/004-player-1280.png` |
| 004-AC31 | ✅ | `e2e/004-gestures.spec.js`, `e2e/004-post.spec.js` |
| 004-AC32 | ✅ | `e2e/004-post.spec.js` |
| 004-AC33 | ✅ | `e2e/004-create.spec.js`; скриншот: `evidence/004-create-360-tg.png`, `evidence/004-create-1440-ru.png`, `evidence/004-feed-360-tg.png`, `evidence/004-feed-1440-en.png`, `evidence/004-post-360-ru.png`, `evidence/004-post-1440-tg.png` |
| 004-AC34 | ✅ | `e2e/004-keyboard.spec.js`, `e2e/004-reading.spec.js` |
| 004-AC35 | ✅ | `e2e/004-create.spec.js`, `e2e/004-post.spec.js` |
| 004-AC36 | ✅ | `e2e/004-create.spec.js`, `e2e/004-post.spec.js` |

- Скриншотҳои 360 ва 1440 барои Create, лента ва пост дар се забон: `evidence/004-{create,feed,post}-{360,1440}-{tg,ru,en}.png`.
- AC16: ду аккаунт роҳи пурраро мегузаранд (`004-create.spec.js`): яке нашр мекунад, обуначӣ дар лента мебинад.
- AC29: пинҳон шудани саҳифаи браузер дар тест тақлид мешавад (`document.hidden`).
- Дар iPhone ва Safari-и воқеӣ санҷида нашудааст.
- Баррасии мустақил анҷом шуд: `report.md`.
