# 009 — Исбот

Тестҳо бо ID-и `[009-ACn]` дар ном. `integration/` дар `server/tests/` аст.

| AC | Ҳолат | Исбот |
|---|---|---|
| 009-AC1 | ✅ | `integration/009-schema.test.js`, `integration/009-chats.test.js`, `e2e/009-chats.spec.js` |
| 009-AC2 | ✅ | `integration/009-schema.test.js`, `integration/009-chats.test.js` |
| 009-AC3 | ✅ | `integration/009-chats.test.js` |
| 009-AC4 | ✅ | `integration/009-live.test.js`, `integration/009-chats.test.js`, `e2e/009-info.spec.js` |
| 009-AC5 | ✅ | `integration/009-chats.test.js`, `e2e/009-chats.spec.js`; скриншот: `evidence/009-AC5-list.png` |
| 009-AC6 | ✅ | `integration/009-voice.test.js`, `integration/009-chats.test.js`, `e2e/009-chats.spec.js`; скриншот: `evidence/009-AC6-request.png` |
| 009-AC7 | ✅ | `integration/009-chats.test.js`, `e2e/009-chats.spec.js` |
| 009-AC8 | ✅ | `integration/009-chats.test.js`, `e2e/009-chats.spec.js`; скриншот: `evidence/009-AC8-search.png` |
| 009-AC9 | ✅ | `integration/009-chats.test.js`, `e2e/009-chats.spec.js` |
| 009-AC10 | ✅ | `integration/009-messages.test.js`, `e2e/009-messages.spec.js` |
| 009-AC11 | ✅ | `integration/009-live.test.js`, `e2e/009-messages.spec.js`; скриншот: `evidence/009-AC11-seen.png` |
| 009-AC12 | ✅ | `integration/009-messages.test.js`, `e2e/009-messages.spec.js`; скриншот: `evidence/009-AC12-failed.png` |
| 009-AC13 | ✅ | `integration/009-schema.test.js`, `integration/009-messages.test.js`, `integration/009-live.test.js`, `e2e/009-messages.spec.js` |
| 009-AC14 | ✅ | `integration/009-messages.test.js`, `e2e/009-messages.spec.js`; скриншот: `evidence/009-AC14-reply.png` |
| 009-AC15 | ✅ | `integration/009-schema.test.js`, `integration/009-messages.test.js`, `e2e/009-messages.spec.js`; скриншот: `evidence/009-AC15-reactions.png` |
| 009-AC16 | ✅ | `integration/009-messages.test.js`, `e2e/009-messages.spec.js` |
| 009-AC17 | ✅ | `integration/009-messages.test.js`, `e2e/009-messages.spec.js` |
| 009-AC18 | ✅ | `integration/009-messages.test.js`, `e2e/009-files.spec.js`; скриншот: `evidence/009-AC18-photo.png`, `evidence/009-AC18-preview.png` |
| 009-AC19 | ✅ | `integration/009-messages.test.js`, `e2e/009-files.spec.js` |
| 009-AC20 | ✅ | `integration/009-voice.test.js`, `e2e/009-files.spec.js`; скриншот: `evidence/009-AC20-recording.png`, `evidence/009-AC20-voice.png` |
| 009-AC21 | ✅ | `e2e/009-files.spec.js`; скриншот: `evidence/009-AC21-denied.png` |
| 009-AC22 | ✅ | `integration/009-share.test.js`, `e2e/009-share.spec.js`; скриншот: `evidence/009-AC22-chosen.png`, `evidence/009-AC22-panel.png` |
| 009-AC23 | ✅ | `integration/009-share.test.js`, `e2e/009-share.spec.js`; скриншот: `evidence/009-AC23-card.png` |
| 009-AC24 | ✅ | `e2e/009-share.spec.js` |
| 009-AC25 | ✅ | `integration/009-share.test.js`, `e2e/009-share.spec.js` |
| 009-AC26 | ✅ | `integration/009-share.test.js`, `e2e/009-path.spec.js`; скриншот: `evidence/009-AC26-unavailable.png` |
| 009-AC27 | ✅ | `integration/009-share.test.js`, `e2e/009-share.spec.js` |
| 009-AC28 | ✅ | `integration/009-share.test.js`, `e2e/009-share.spec.js`; скриншот: `evidence/009-AC28-chat.png`, `evidence/009-AC28-reply.png` |
| 009-AC29 | ✅ | `integration/009-live.test.js`, `e2e/009-messages.spec.js`; скриншот: `evidence/009-AC29-typing.png` |
| 009-AC30 | ✅ | `integration/009-live.test.js`, `e2e/009-messages.spec.js` |
| 009-AC31 | ✅ | `integration/009-live.test.js`, `e2e/009-info.spec.js`; скриншот: `evidence/009-AC31-settings.png` |
| 009-AC32 | ✅ | `e2e/009-info.spec.js`; скриншот: `evidence/009-AC32-info.png` |
| 009-AC33 | ✅ | `integration/009-share.test.js`, `e2e/009-info.spec.js`; скриншот: `evidence/009-AC33-report.png` |
| 009-AC34 | ✅ | `integration/009-share.test.js`, `integration/009-live.test.js`, `e2e/009-info.spec.js` |
| 009-AC35 | ✅ | `integration/009-messages.test.js`, `integration/009-live.test.js`, `e2e/009-path.spec.js`; скриншот: `evidence/009-AC35-path.png` |
| 009-AC36 | ✅ | `e2e/009-chats.spec.js`; скриншот: `evidence/009-AC36-empty.png` |
| 009-AC37 | ✅ | `e2e/009-layout.spec.js`; скриншот: `evidence/009-AC37-*.png` |

## Санҷиши умумӣ

- 2026-12-25: `npm test` — 405 гузашт, 0 хато. `typecheck:client` ва `build:client` бе хато.
- 2026-12-25: `npm run test:e2e` дар ду қисм — 276 гузашт, 6 гузаронида нашуд (skip), 1 афтод. Афтода `[005-AC37]` буд: дар саҳифаи махфият тугмаи дуюм (Active Status) пайдо шуд. Тест ислоҳ ва аз нав гузаронида шуд.
- Баъди он дар рӯйхати чатҳо матни ҷавоб ба Story илова шуд, `009-share` ва `005-accounts` аз нав гузаштанд.
- Voice Message бо микрофони сохтаи Chrome санҷида шуд. Микрофони воқеиро Ваҳоб бояд як бор санҷад.
