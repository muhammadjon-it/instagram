import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";

// Рӯйхати худи браузер: дар телефон ва бо клавиатура худаш дуруст кор мекунад.
export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <span className="relative inline-flex">
      <select
        className={cn(
          "h-11 w-full appearance-none rounded-field border border-line bg-bg pr-10 pl-4 text-base text-ink aria-invalid:border-danger-ink",
          className,
        )}
        {...props}
      />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
    </span>
  );
}
