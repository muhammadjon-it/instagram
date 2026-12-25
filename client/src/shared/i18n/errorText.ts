import type { ApiError } from "@/shared/api/client";
import type { Messages } from "./messages";

// Матни хатои сервер ба забони интихобшуда. Хатои ношинос матни умумӣ мегирад.
export function errorText(t: Messages, error: ApiError) {
  const key = error.messageKey?.replace(
    "errors.",
    "",
  ) as keyof Messages["errors"];
  return t.errors[key] ?? t.errors.internal;
}
