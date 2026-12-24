// Паёми якдафъаина барои саҳифаи вуруд: саҳифа пурра аз нав кушода мешавад, пас ҳолати React намемонад.
const KEY = "ig_notice";

export type Notice =
  | { kind: "passwordReset" | "passwordChanged" | "deactivated" }
  | { kind: "deleted"; deleteAt: string };

export const leaveNotice = (notice: Notice) =>
  sessionStorage.setItem(KEY, JSON.stringify(notice));

export function takeNotice(): Notice | null {
  const text = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  return text ? JSON.parse(text) : null;
}
