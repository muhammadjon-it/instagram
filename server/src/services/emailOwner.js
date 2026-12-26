import crypto from "node:crypto";

const NOBODY = "@invalid";

// Ҳисоби бо SMS сохташуда почта надорад (R-283). Сутуни email холӣ буда наметавонад,
// пас ба ҷояш суроғаи тасодуфии ғайриимкон меистад, ки берун намебарояд.
export const noEmail = () => `none_${crypto.randomUUID()}${NOBODY}`;
export const realEmail = (row) =>
  row.email.endsWith(NOBODY) ? null : row.email;
