---
status: draft
change: "005"
---

# 005 — Evidence

`integration/` бо PostgreSQL-и воқеӣ, `e2e/` дар Chrome бо build-и пурра ва базаи алоҳида кор мекунанд.

| AC | Status | Evidence |
|---|---|---|
| 005-AC1 | ✅ | `integration/005-recovery.test.js`, `e2e/005-login.spec.js`; скриншот: `evidence/recovery-1280.png` |
| 005-AC2 | ✅ | `integration/005-recovery.test.js`, `e2e/005-login.spec.js` |
| 005-AC3 | ✅ | `integration/005-recovery.test.js`, `e2e/005-login.spec.js` |
| 005-AC4 | ✅ | `integration/005-recovery.test.js` |
| 005-AC5 | ✅ | `integration/005-recovery.test.js`, `e2e/005-login.spec.js` |
| 005-AC6 | ✅ | `integration/005-recovery.test.js`, `e2e/005-login.spec.js` |
| 005-AC7 | ✅ | `integration/005-security.test.js`, `e2e/005-security.spec.js`; скриншот: `evidence/password-1280.png` |
| 005-AC8 | ✅ | `integration/005-security.test.js`, `e2e/005-security.spec.js` |
| 005-AC9 | ✅ | `integration/005-two-factor.test.js`, `e2e/005-security.spec.js` |
| 005-AC10 | ✅ | `integration/005-two-factor.test.js`, `e2e/005-path.spec.js`, `e2e/005-security.spec.js` |
| 005-AC11 | ✅ | `integration/005-login.test.js`, `integration/005-two-factor.test.js`, `totp.test.js`, `e2e/005-security.spec.js`; скриншот: `evidence/authenticator-1280.png` |
| 005-AC12 | ✅ | `integration/005-schema.test.js`, `integration/005-two-factor.test.js`, `e2e/005-security.spec.js` |
| 005-AC13 | ✅ | `integration/005-schema.test.js`, `integration/005-two-factor.test.js`, `e2e/005-security.spec.js`; скриншот: `evidence/backup-codes-1280.png` |
| 005-AC14 | ✅ | `integration/005-two-factor.test.js`, `e2e/005-security.spec.js`; скриншот: `evidence/two-factor-1280.png` |
| 005-AC15 | ✅ | `integration/005-two-factor.test.js`, `e2e/005-security.spec.js` |
| 005-AC16 | ✅ | `integration/005-two-factor.test.js`, `e2e/005-security.spec.js` |
| 005-AC17 | ✅ | `integration/005-login.test.js`, `e2e/005-login.spec.js`, `e2e/005-path.spec.js` |
| 005-AC18 | ✅ | `integration/005-login.test.js`, `e2e/005-login.spec.js`; скриншот: `evidence/second-step-1280.png` |
| 005-AC19 | ✅ | `integration/005-login.test.js`, `totp.test.js`, `e2e/005-security.spec.js` |
| 005-AC20 | ✅ | `integration/005-login.test.js`, `e2e/005-login.spec.js`, `e2e/005-path.spec.js` |
| 005-AC21 | ✅ | `integration/005-login.test.js` |
| 005-AC22 | ✅ | `integration/005-login.test.js`, `e2e/005-login.spec.js` |
| 005-AC23 | ✅ | `integration/005-login.test.js` |
| 005-AC24 | ✅ | `e2e/005-settings.spec.js`; скриншот: `evidence/settings-1280.png`, `evidence/settings-list-375.png` |
| 005-AC25 | ✅ | `integration/005-schema.test.js`, `integration/005-settings.test.js`, `e2e/005-settings.spec.js` |
| 005-AC26 | ✅ | `integration/005-settings.test.js`, `e2e/005-settings.spec.js` |
| 005-AC27 | ✅ | `integration/005-settings.test.js`, `e2e/005-settings.spec.js`; скриншот: `evidence/appearance-dark-1280.png` |
| 005-AC28 | ✅ | `e2e/005-settings.spec.js`; скриншот: `evidence/privacy-1280.png` |
| 005-AC29 | ✅ | `integration/005-security.test.js`, `e2e/005-security.spec.js`; скриншот: `evidence/sessions-1280.png` |
| 005-AC30 | ✅ | `integration/005-security.test.js`, `e2e/005-security.spec.js` |
| 005-AC31 | ✅ | `integration/005-export.test.js`, `e2e/005-account.spec.js`; скриншот: `evidence/data-1280.png` |
| 005-AC32 | ✅ | integration ва e2e `[005-AC32] [007-AC15]`, `changes/007-notifications-search/evidence/005-notifications-1280.png` |
| 005-AC33 | ✅ | `integration/009-live.test.js` (`[009-AC31]`), `e2e/009-info.spec.js`; скриншот: `changes/009-direct-sharing/evidence/009-AC31-settings.png` |
| 005-AC34 | ✅ | `integration/005-activity.test.js`, `e2e/005-activity.spec.js`; скриншот: `evidence/005-AC34-activity-1280.png`, `evidence/005-AC34-activity-360.png` |
| 005-AC35 | ✅ | `e2e/005-accounts.spec.js`; скриншот: `evidence/more-1280.png`, `evidence/more-375.png` |
| 005-AC36 | ✅ | `integration/005-settings.test.js`, `e2e/005-accounts.spec.js` |
| 005-AC37 | ✅ | `integration/005-accounts.test.js`, `e2e/005-accounts.spec.js` |
| 005-AC38 | ✅ | `integration/005-accounts.test.js`, `e2e/005-accounts.spec.js`; скриншот: `evidence/switch-1280.png` |
| 005-AC39 | ✅ | `integration/005-accounts.test.js`, `e2e/005-accounts.spec.js` |
| 005-AC40 | ✅ | `integration/005-accounts.test.js`, `e2e/005-accounts.spec.js`; скриншот: `evidence/logout-1280.png` |
| 005-AC41 | ✅ | `integration/005-hidden.test.js`, `e2e/005-account.spec.js`; скриншот: `evidence/account-1280.png` |
| 005-AC42 | ✅ | `integration/005-hidden.test.js`, `integration/005-schema.test.js` |
| 005-AC43 | ✅ | `integration/005-hidden.test.js`, `e2e/005-account.spec.js`; скриншот: `evidence/delete-1280.png` |
| 005-AC44 | ✅ | `integration/005-hidden.test.js`, `e2e/005-login.spec.js`; скриншот: `evidence/restore-1280.png` |
| 005-AC45 | ✅ | `integration/005-hidden.test.js` |
| 005-AC46 | ✅ | `integration/005-hidden.test.js` |
| 005-AC47 | ✅ | `integration/005-activity.test.js` (ҳазфи ниҳоӣ, шумораҳо), `integration/006-hidden.test.js` (пинҳон ва бозгашт) |
| 005-AC48 | ✅ | `integration/005-security.test.js`, `integration/005-settings.test.js` |
| 005-AC49 | ✅ | `integration/005-recovery.test.js`, `e2e/005-login.spec.js`, `e2e/005-security.spec.js`, `e2e/005-settings.spec.js` |
| 005-AC50 | ✅ | `e2e/005-layout.spec.js`; скриншот: `evidence/layout-two-factor-DARK-1440-tg.png`, `evidence/layout-qr-LIGHT-360-tg.png`, `evidence/layout-more-DARK-360-tg.png`, `evidence/layout-reset-LIGHT-1440-tg.png` |
| 005-AC51 | ✅ | `e2e/005-layout.spec.js` |

- T18 2026-12-26 тайёр шуд: ҳамаи 51 AC-и 005 исбот доранд.
- Санҷиши дастии боқимонда: сканери QR бо телефони воқеӣ ва Google Authenticator. Тест танҳо исбот мекунад, ки QR ҳамон калидро дорад. Паёми воқеии Email (SMTP) низ санҷида нашуд.
- Код пеш аз тестҳо навишта шуд. Нақша тартиби баръаксро мехост.

## Натиҷаи 2026-12-24
- `npm test`: 246 гузашт, 0 хато.
- `npm run typecheck:client`, `npm run build:client`: хато нест.
- `test:e2e` дар гурӯҳҳо: 002, 003, 004 ва 005 гузаштанд. Бори аввал, ки чор гурӯҳ якҷоя мерафт, як тести 004 ва ду тести сервер аз вақт гузаштанд; алоҳида ҳама гузаштанд.
