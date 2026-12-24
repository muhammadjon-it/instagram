// E2E_SLOT=1, 2, … — нусхаи алоҳидаи портҳо, база ва паёмҳо: якчанд гурӯҳи тестро ҳамзамон иҷро кардан мумкин аст.
export const SLOT = Number(process.env.E2E_SLOT ?? 0);
// 3101 ва 4101-ро худи 002-errors.spec.js истифода мебарад.
export const WEB_PORT = 3100 + SLOT * 10;
export const API_PORT = 4100 + SLOT * 10;
const name = SLOT ? `_${SLOT}` : "";
export const WEB = `http://localhost:${WEB_PORT}`;
export const API = `http://localhost:${API_PORT}`;
export const DATABASE = `${name}_e2e_test`;
export const OUTBOX = `var/e2e-outbox${name}`;
export const OUTPUT = SLOT ? `var/e2e-results${name}` : "test-results";
