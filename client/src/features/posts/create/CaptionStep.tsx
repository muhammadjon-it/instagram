"use client";

import { useMe } from "@/features/auth/session";
import { Avatar } from "@/shared/ui/Avatar";
import { CaptionField } from "../CaptionField";
import { setCaption, useCreate } from "./createStore";
import { LookPreview } from "./LookPreview";

export function CaptionStep() {
  const { username, avatarMediaId } = useMe();
  const caption = useCreate((state) => state.caption);
  return (
    <div className="flex min-h-0 flex-1 flex-col md:h-[480px] md:flex-none md:flex-row">
      <LookPreview />
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto md:w-[340px] md:flex-none md:border-l md:border-line">
        <p className="flex items-center gap-3 px-4 pt-4 pb-2 text-sm font-semibold">
          <Avatar
            name={username}
            mediaId={avatarMediaId}
            className="size-7 text-xs"
          />
          <span className="truncate">{username}</span>
        </p>
        <CaptionField value={caption} onChange={setCaption} plain />
      </div>
    </div>
  );
}
