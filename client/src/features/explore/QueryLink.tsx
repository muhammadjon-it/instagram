"use client";

import type { ComponentProps } from "react";

// Пайванд ба ҳамин саҳифа бо дигар query: суроға ва таърих иваз мешаванд, саҳифа аз сервер пурсида намешавад.
export function QueryLink({
  href,
  active,
  onAgain,
  ...props
}: ComponentProps<"a"> & {
  href: string;
  active: boolean;
  onAgain?: () => void;
}) {
  return (
    <a
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        if (active) onAgain?.();
        else window.history.pushState(null, "", href);
      }}
      {...props}
    />
  );
}
