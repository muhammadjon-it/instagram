"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { countCharacters, MAX_CAPTION } from "../captionText";
import { CaptionField } from "../CaptionField";
import { setCaption, useCreate } from "./createStore";
import { usePublish } from "./usePublish";

export function CaptionStep() {
  const t = useT();
  const caption = useCreate((state) => state.caption);
  const publish = usePublish();
  return (
    <div className="flex flex-col gap-4">
      <CaptionField value={caption} onChange={setCaption} />
      <div className="flex gap-2">
        <Button
          size="profile"
          variant="secondary"
          className="flex-1"
          onClick={() => useCreate.setState({ phase: "edit" })}
        >
          {t.common.back}
        </Button>
        <Button
          size="profile"
          className="flex-1"
          disabled={countCharacters(caption) > MAX_CAPTION}
          onClick={publish}
        >
          {t.posts.create.publish}
        </Button>
      </div>
    </div>
  );
}
