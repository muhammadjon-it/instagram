"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useFail } from "@/features/interactions/api";
import { Toggle } from "@/features/profile/Toggle";
import { uploadImage } from "@/features/profile/useProfile";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { patchChat, refreshChats, useConfigure, type Chat } from "./api";

// Акси худ ба ҷойи фони чат (R-174).
export function WallpaperField({ chat }: { chat: Chat }) {
  const words = useT().chatCards;
  const configure = useConfigure(chat.id);
  const picker = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: async (file: File) =>
      configure.mutateAsync({
        wallpaperId: await uploadImage(file, "chat-wallpaper"),
      }),
    onError: useFail(),
  });
  return (
    <div className="flex flex-col gap-2 pt-4">
      <p className="font-semibold">{words.wallpaper}</p>
      <p className="text-xs text-muted">{words.wallpaperHint}</p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          pending={upload.isPending}
          onClick={() => picker.current?.click()}
        >
          {words.choosePhoto}
        </Button>
        {chat.wallpaperId && (
          <Button
            variant="ghost"
            disabled={configure.isPending || upload.isPending}
            onClick={() => configure.mutate({ wallpaperId: null })}
          >
            {words.removePhoto}
          </Button>
        )}
      </div>
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label={words.wallpaper}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) upload.mutate(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}

// Реҷаро ҳар ду тараф мебинанд ва иваз мекунанд (R-171).
export function VanishToggle({ chat }: { chat: Chat }) {
  const words = useT().chatCards;
  const client = useQueryClient();
  const change = useMutation({
    mutationFn: (on: boolean) =>
      api<Chat>(`/conversations/${chat.id}/vanish`, {
        method: "PUT",
        body: { on },
      }),
    onSuccess(next) {
      patchChat(client, chat.id, (data) => ({ ...data, chat: next }));
      return refreshChats(client);
    },
    onError: useFail(),
  });
  return (
    <div className="pt-4">
      <Toggle
        label={words.vanish}
        checked={chat.vanishing}
        disabled={change.isPending}
        onChange={(on) => change.mutate(on)}
      />
      <p className="text-xs text-muted">{words.vanishHint}</p>
    </div>
  );
}
