import type { KeyboardEvent } from "react";

// Click ба тугмаи худи форма: тугмаи хомӯш ё банд чизе намефиристад.
function submit(event: KeyboardEvent<HTMLTextAreaElement>) {
  // Enter ҳангоми интихоби ҳарф дар клавиатураи дигар забон фиристодан нест.
  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
  const button = event.currentTarget.form?.querySelector<HTMLButtonElement>(
    "button[type=submit]",
  );
  if (!button) return;
  event.preventDefault();
  if (!event.repeat) button.click();
}

// Матни кӯтоҳ (шарҳ): Enter мефиристад, Shift+Enter сатри нав.
export function submitOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (!event.shiftKey) submit(event);
}

// Матни дароз (тавсиф, bio): Enter сатри нав, Ctrl+Enter ё Cmd+Enter мефиристад.
export function submitOnCtrlEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.ctrlKey || event.metaKey) submit(event);
}
