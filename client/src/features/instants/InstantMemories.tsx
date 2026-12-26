"use client";

import { ArrowLeft, Copy } from "lucide-react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { InstantArchive } from "./InstantArchive";
import { IconButton, Screen, ScreenHeader } from "./Screen";

// Аксҳои худ аз тугмаи чор чоркунҷаи камера. Ҳамон рӯйхат дар /archive/instants ҳам ҳаст.
export function InstantMemories({
  onBack,
  onStack,
}: {
  onBack: () => void;
  onStack?: () => void;
}) {
  const t = useT();
  return (
    <Screen title={t.instants.archiveOpen} onClose={onBack}>
      <ScreenHeader
        title={t.instants.archiveOpen}
        end={
          onStack && (
            <IconButton aria-label={t.instants.stack} onClick={onStack}>
              <Copy className="size-6 -scale-x-100" aria-hidden="true" />
            </IconButton>
          )
        }
      >
        <IconButton aria-label={t.common.back} onClick={onBack}>
          <ArrowLeft className="size-6" aria-hidden="true" />
        </IconButton>
      </ScreenHeader>
      <div className="min-h-0 flex-1 overflow-y-auto pb-6">
        <InstantArchive />
      </div>
    </Screen>
  );
}
