"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { chosenAspect, useCreate } from "./createStore";
import { Preview } from "./CropStep";

const arrow =
  "absolute top-1/2 size-8 -translate-y-1/2 bg-black/55 text-white hover:bg-black/75";

// Файли интихобшуда бо буриш ва филтраш, дар тарафи чапи қадамҳои филтр ва тавсиф.
export function LookPreview() {
  const t = useT();
  const { items, selected, ratio } = useCreate();
  const item = items[selected];
  const aspect = chosenAspect(ratio, items) ?? 1;
  if (!item) return null;
  const go = (index: number, side: string, Icon: typeof ChevronLeft) =>
    items[index] && (
      <Button
        variant="ghost"
        size="icon"
        className={cn(arrow, side)}
        aria-label={t.posts.create.file(index + 1, items[index].file.name)}
        onClick={() => useCreate.setState({ selected: index })}
      >
        <Icon aria-hidden="true" className="size-5" />
      </Button>
    );
  return (
    <div className="relative flex shrink-0 items-center justify-center bg-surface max-md:h-[34dvh] md:w-[366px]">
      <div
        className="relative isolate max-h-full overflow-hidden max-md:h-full md:w-full"
        style={{ aspectRatio: aspect }}
      >
        <Preview item={item} aspect={aspect} />
      </div>
      {go(selected - 1, "left-2", ChevronLeft)}
      {go(selected + 1, "right-2", ChevronRight)}
    </div>
  );
}
