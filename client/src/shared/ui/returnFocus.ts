// Radix фокусро танҳо ба DialogTrigger бармегардонад. Равзанаи бе он (аз меню ё аз state кушодашуда)
// онро гум мекард, барои ҳамин ҷойҳои охирини фокус ин ҷо мемонанд.
const recent: HTMLElement[] = [];

if (typeof document !== "undefined")
  document.addEventListener("focusin", ({ target }) => {
    const element = target as HTMLElement;
    if (element.closest("[role=menu], [data-radix-focus-guard]")) return;
    recent.push(element);
    if (recent.length > 20) recent.shift();
  });

// Барои onCloseAutoFocus: охирин ҷойе, ки ҳанӯз дар саҳифа ҳаст ва дар худи равзана нест.
export function returnFocus(event: Event) {
  const closing = event.target as HTMLElement;
  const place = recent.findLast(
    (element) => element.isConnected && !closing.contains(element),
  );
  if (!place) return;
  event.preventDefault();
  place.focus();
}
