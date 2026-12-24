---
status: draft
change: "002"
---

# 002 — Evidence

Тестҳои `integration/` бо PostgreSQL-и воқеӣ, тестҳои `e2e/` дар Chrome бо build-и пурра ва базаи алоҳида кор мекунанд. Номи ҳар тест рақами AC-ро дорад.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 002-AC1 | ✅ | `integration/002-web-server.test.js`, `e2e/002-login.spec.js`; скриншот: `evidence/login-1440.png`, `evidence/login-360.png` |
| 002-AC2 | ✅ | `tests/mailer.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот: `evidence/code-1440.png`, `evidence/code-360.png` |
| 002-AC3 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC4 | ✅ | `integration/002-schema.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC5 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC6 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC7 | ✅ | `tests/mailer.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC8 | ✅ | `integration/002-schema.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC9 | ✅ | `tests/auth-rules.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот: `evidence/signup-errors-1440.png`, `evidence/signup-errors-360.png` |
| 002-AC10 | ✅ | `tests/auth-rules.test.js`, `integration/002-login.test.js`, `integration/002-schema.test.js`, `integration/002-session.test.js`, `integration/002-web-server.test.js`, `e2e/002-login.spec.js` |
| 002-AC11 | ✅ | `tests/auth-rules.test.js`, `integration/002-login.test.js`, `e2e/002-login.spec.js` |
| 002-AC12 | ✅ | `integration/002-login.test.js`, `integration/002-schema.test.js`, `integration/002-session.test.js`, `integration/002-web-server.test.js`, `e2e/002-login.spec.js` |
| 002-AC13 | ✅ | `integration/002-login.test.js`, `integration/002-session.test.js`, `e2e/002-session.spec.js` |
| 002-AC14 | ✅ | `integration/002-session.test.js`, `integration/002-web-server.test.js`, `e2e/002-session.spec.js` |
| 002-AC15 | ✅ | `integration/002-session.test.js` |
| 002-AC16 | ✅ | `tests/i18n.test.js`, `e2e/002-login.spec.js`, `e2e/002-shell.spec.js` |
| 002-AC17 | ✅ | `integration/002-login.test.js`, `e2e/002-session.spec.js` |
| 002-AC18 | ✅ | `e2e/002-shell.spec.js`; скриншот: `evidence/home-1440.png` |
| 002-AC19 | ✅ | `e2e/002-shell.spec.js` |
| 002-AC20 | ✅ | `e2e/002-shell.spec.js`; скриншот: `evidence/home-360.png` |
| 002-AC21 | ✅ | `e2e/002-shell.spec.js` |
| 002-AC22 | ✅ | `e2e/002-shell.spec.js` |
| 002-AC23 | ✅ | `e2e/002-shell.spec.js` |
| 002-AC24 | ✅ | `e2e/002-shell.spec.js` |
| 002-AC25 | ✅ | `e2e/002-shell.spec.js` |
| 002-AC26 | ✅ | `integration/002-web-server.test.js`, `e2e/002-errors.spec.js`, `e2e/002-login.spec.js` |
| 002-AC27 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC28 | ✅ | `e2e/002-layout.spec.js`, `e2e/002-login.spec.js` |
| 002-AC29 | ✅ | `e2e/002-layout.spec.js`, `e2e/002-login.spec.js` |
| 002-AC30 | ✅ | `tests/auth-rules.test.js`, `tests/signup-form.test.js`, `e2e/002-signup.spec.js` |
| 002-AC31 | ✅ | `tests/auth-rules.test.js`, `integration/002-schema.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC32 | ✅ | `integration/002-session.test.js`, `e2e/002-session.spec.js` |
| 002-AC33 | ✅ | `tests/i18n.test.js`, `e2e/002-errors.spec.js` |
| 002-AC34 | ✅ | `e2e/002-shell.spec.js` |
| 002-AC35 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC36 | ✅ | `tests/i18n.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC37 | ✅ | `e2e/002-shell.spec.js`; скриншот: `evidence/home-1440.png`, `evidence/home-360.png` |
| 002-AC38 | ✅ | `e2e/002-shell.spec.js` |
| 002-AC39 | ❌ | T7 мавқуф: технологияи паёми зинда интихоб нашудааст |
| 002-AC40 | ⚠️ | `integration/002-login.test.js`, `integration/002-session.test.js`, `integration/002-web-server.test.js`. Барои HTTP исбот шуд; барои пайвасти зинда баъди T7 |
| 002-AC41 | ✅ | `e2e/002-shell.spec.js` |
| 002-AC42 | ✅ | `e2e/002-layout.spec.js`; скриншот: `evidence/login-1440.png`, `evidence/home-1440.png` |
| 002-AC43 | ✅ | `integration/002-signup.test.js` |
| 002-AC44 | ✅ | `integration/002-session.test.js` |
| 002-AC45 | ✅ | `e2e/002-session.spec.js` |
| 002-AC46 | ✅ | `e2e/002-shell.spec.js` |

## Checks
- [x] typecheck ва build-и client
- [x] lint (танҳо синтаксиси `app.js`; линтери воқеӣ нест)
- [x] tests: 124 сервер (42 + 82), 44 браузер, 2026-12-24
- [ ] review (gate 4): reviewer-и мустақил ҳанӯз нахондааст, танҳо худи муаллиф код ва скриншотҳоро дид

## Not done
- 002-AC39 ва қисми зиндаи 002-AC40: T7, интизори интихоби технология.

## Unsure about
- 002-AC8 дар браузер: ҳолати «ном баъди рамз банд шуд» бо ҷавоби сохтаи сервер санҷида шуд; худи сервер дар `integration/` бо базаи воқеӣ.
- 002-AC25: шумораи нохонда бо ҷавоби сохта санҷида шуд, шумораи воқеиро 007 ва 009 медиҳанд.
- Email-и воқеӣ: Gmail як паёмро қабул кард, вале расидани он ба қуттӣ тасдиқ нашудааст.
- Тестҳо танҳо дар Chrome гузаронида шуданд, на дар Safari ё Firefox ва на дар телефони воқеӣ.
