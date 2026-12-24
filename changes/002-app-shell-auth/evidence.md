---
status: done
change: "002"
---

# 002 — Evidence

Тестҳои `integration/` бо PostgreSQL-и воқеӣ, тестҳои `e2e/` дар Chrome бо build-и пурра ва базаи алоҳида кор мекунанд. Номи ҳар тест рақами AC-ро дорад.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 002-AC1 | ✅ | `integration/002-web-server.test.js`, `e2e/002-login.spec.js`; скриншот `evidence/002-AC1.png` |
| 002-AC2 | ✅ | `tests/mailer.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC2.png` |
| 002-AC3 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC3.png` |
| 002-AC4 | ✅ | `integration/002-schema.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC4.png` |
| 002-AC5 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC5.png` |
| 002-AC6 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC7 | ✅ | `tests/mailer.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC7.png` |
| 002-AC8 | ✅ | `integration/002-schema.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC8.png` |
| 002-AC9 | ✅ | `tests/auth-rules.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC9.png` |
| 002-AC10 | ✅ | `tests/auth-rules.test.js`, `integration/002-login.test.js`, `integration/002-schema.test.js`, `integration/002-session.test.js`, `integration/002-signup.test.js`, `integration/002-web-server.test.js`, `e2e/002-login.spec.js`; скриншот `evidence/002-AC10.png` |
| 002-AC11 | ✅ | `tests/auth-rules.test.js`, `integration/002-login.test.js`, `e2e/002-login.spec.js`; скриншот `evidence/002-AC11.png` |
| 002-AC12 | ✅ | `integration/002-login.test.js`, `integration/002-schema.test.js`, `integration/002-session.test.js`, `integration/002-web-server.test.js`, `e2e/002-login.spec.js`; скриншот `evidence/002-AC12.png` |
| 002-AC13 | ✅ | `integration/002-login.test.js`, `integration/002-session.test.js`, `e2e/002-session.spec.js`; скриншот `evidence/002-AC13.png` |
| 002-AC14 | ✅ | `integration/002-session.test.js`, `integration/002-web-server.test.js`, `e2e/002-session.spec.js`; скриншот `evidence/002-AC14.png` |
| 002-AC15 | ✅ | `integration/002-session.test.js` |
| 002-AC16 | ✅ | `tests/i18n.test.js`, `e2e/002-login.spec.js`, `e2e/002-shell.spec.js`; скриншот `evidence/002-AC16.png` |
| 002-AC17 | ✅ | `integration/002-login.test.js`, `e2e/002-session.spec.js`; скриншот `evidence/002-AC17.png` |
| 002-AC18 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC18.png` |
| 002-AC19 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC19.png` |
| 002-AC20 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC20.png` |
| 002-AC21 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC21.png` |
| 002-AC22 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC22.png` |
| 002-AC23 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC23.png` |
| 002-AC24 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC24.png` |
| 002-AC25 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC25.png` |
| 002-AC26 | ✅ | `integration/002-web-server.test.js`, `e2e/002-errors.spec.js`, `e2e/002-login.spec.js`; скриншот `evidence/002-AC26.png` |
| 002-AC27 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC27.png` |
| 002-AC28 | ✅ | `e2e/002-layout.spec.js`, `e2e/002-login.spec.js`; скриншот `evidence/002-AC28-en-1440.png`, `evidence/002-AC28-en-360.png`, `evidence/002-AC28-ru-1440.png`, `evidence/002-AC28-ru-360.png`, `evidence/002-AC28-tg-1440.png`, `evidence/002-AC28-tg-360.png` |
| 002-AC29 | ✅ | `e2e/002-layout.spec.js`, `e2e/002-login.spec.js`; скриншот `evidence/002-AC29.png` |
| 002-AC30 | ✅ | `tests/auth-rules.test.js`, `tests/signup-form.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC30.png` |
| 002-AC31 | ✅ | `tests/auth-rules.test.js`, `integration/002-schema.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC31.png` |
| 002-AC32 | ✅ | `integration/002-session.test.js`, `e2e/002-session.spec.js` |
| 002-AC33 | ✅ | `tests/i18n.test.js`, `e2e/002-errors.spec.js`; скриншот `evidence/002-AC33.png` |
| 002-AC34 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC34.png` |
| 002-AC35 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC35.png` |
| 002-AC36 | ✅ | `tests/i18n.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `evidence/002-AC36.png` |
| 002-AC37 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC37.png` |
| 002-AC38 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC38.png` |
| 002-AC39 | ✅ | `integration/002-live.test.js`, `e2e/002-live.spec.js` |
| 002-AC40 | ✅ | `integration/002-live.test.js`, `integration/002-login.test.js`, `integration/002-session.test.js`, `integration/002-web-server.test.js` |
| 002-AC41 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC41.png` |
| 002-AC42 | ✅ | `e2e/002-layout.spec.js`, `e2e/002-shell.spec.js`; скриншот `evidence/002-AC42.png` |
| 002-AC43 | ✅ | `integration/002-signup.test.js` |
| 002-AC44 | ✅ | `integration/002-session.test.js` |
| 002-AC45 | ✅ | `e2e/002-session.spec.js`; скриншот `evidence/002-AC45.png` |
| 002-AC46 | ✅ | `e2e/002-shell.spec.js`; скриншот `evidence/002-AC46.png` |

## Checks
- [x] typecheck ва build-и client
- [x] lint (танҳо синтаксиси `app.js`; линтери воқеӣ нест)
- [x] tests: 132 сервер (43 unit + 89 integration), 55 браузер (аз онҳо 6 танҳо скриншот мегиранд), 2026-12-24, баъди ислоҳҳои баррасӣ. `commands` дар `workflow.config.json` холӣ аст, фармонҳои AGENTS.md истифода шуданд
- [x] review (gate 4): 4 reviewer-и мустақил ва 2 баррасии тасдиқӣ. Ҳамаи эродҳои ҷиддӣ ислоҳ шуданд, ҳар кадом бо тест (`report.md`)

## Not done
- nothing

## Unsure about
- 002-AC8 дар браузер: ҳолати «ном баъди рамз банд шуд» бо ҷавоби сохтаи сервер санҷида шуд; худи сервер дар `integration/` бо базаи воқеӣ.
- 002-AC25: шумораи нохонда бо ҷавоби сохта санҷида шуд, шумораи воқеиро 007 ва 009 медиҳанд.
- Email-и воқеӣ: тестҳо онро намефиристанд. Муҳаммадҷон 2026-12-24 дар компютери худ, бо танзими Gmail, аккаунт сохт ва хабар дод, ки кор кард.
- Ислоҳҳои охирин (андозаи рӯз/моҳ/сол ва ҳалқаи Profile) низ аз баррасӣ гузаштанд, эроди ҷиддӣ нест. Profile-и фаъолро тест исбот мекунад, скриншоти алоҳида надорад.
- Эродҳои ихтиёрии баррасӣ, ки ислоҳ нашуданд, дар `report.md` ҳастанд.
- Тестҳо танҳо дар Chrome гузаронида шуданд, на дар Safari ё Firefox ва на дар телефони воқеӣ.
