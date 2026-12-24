"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/input";

export function PasswordField({
  label,
  ...props
}: Omit<ComponentProps<typeof Field>, "label" | "type" | "action"> & {
  label?: string;
}) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Field
      {...props}
      label={label ?? t.auth.password}
      type={visible ? "text" : "password"}
      action={
        <Button
          variant="ghost"
          size="icon"
          aria-label={visible ? t.auth.hidePassword : t.auth.showPassword}
          onClick={() => setVisible(!visible)}
        >
          <Icon className="size-5 text-muted" aria-hidden="true" />
        </Button>
      }
    />
  );
}
