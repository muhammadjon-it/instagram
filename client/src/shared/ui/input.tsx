import { cn } from "cn";
import { useId, type ComponentProps, type ReactNode } from "react";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-field border border-line bg-bg px-4 text-base text-ink transition-colors placeholder:text-muted focus:border-primary focus:outline-1 focus:outline-offset-0 focus:outline-primary aria-invalid:border-danger-ink",
        className,
      )}
      {...props}
    />
  );
}

// Майдони баланд бо тамға дар дохил ва хато дар зер. action: тугма дар кунҷи рост.
export function Field({
  label,
  error,
  action,
  className,
  ...props
}: ComponentProps<"input"> & {
  label: string;
  error?: string;
  action?: ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <div className="relative">
        <Input
          id={id}
          placeholder=" "
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn("peer h-15 pt-5", action && "pr-14", className)}
          {...props}
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute top-2 left-4 text-xs text-muted transition-all duration-150 peer-placeholder-shown:top-4.5 peer-placeholder-shown:text-base peer-focus:top-2 peer-focus:text-xs peer-autofill:top-2 peer-autofill:text-xs"
        >
          {label}
        </label>
        {action && (
          <div className="absolute inset-y-0 right-2 flex items-center">
            {action}
          </div>
        )}
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

export function FieldError({
  id,
  children,
}: {
  id: string;
  children?: string;
}) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 px-4 text-sm text-danger-ink">
      {children}
    </p>
  );
}
