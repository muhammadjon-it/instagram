import { phoneOf } from "./authRules.js";

// Як майдон: номи корбар, рақам ё почта (R-283).
// key: ҳамаи навиштҳои як рақам як ҳисоби кӯшишҳо доранд.
export function readLogin(text) {
  const name = text.trim().toLowerCase();
  const phone = phoneOf(name);
  return {
    phone,
    key: phone ?? name,
    where: { OR: [{ username: name }, phone ? { phone } : { email: name }] },
  };
}
