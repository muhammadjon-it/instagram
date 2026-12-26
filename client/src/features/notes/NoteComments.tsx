"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SendHorizontal, X } from "lucide-react";
import { useState } from "react";
import { useFail } from "@/features/interactions/api";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import type { Author } from "./api";

type Comment = {
  id: string;
  body: string;
  author: Author;
  canDelete: boolean;
};
type Data = { comments: Comment[] };

// Шарҳҳои ошкор: онҳоро ҳамон касоне мебинанд, ки худи Note-ро (R-178).
export function NoteComments({ noteId }: { noteId: string }) {
  const t = useT();
  const words = t.lists.note;
  const client = useQueryClient();
  const key = ["note-comments", noteId];
  const [text, setText] = useState("");
  const query = useQuery({
    queryKey: key,
    queryFn: () => api<Data>(`/notes/${noteId}/comments`),
    staleTime: 0,
  });
  const onError = useFail();
  const add = useMutation({
    mutationFn: (body: string) =>
      api<Data>(`/notes/${noteId}/comments`, {
        method: "POST",
        body: { body },
      }),
    onSuccess(data) {
      client.setQueryData(key, data);
      setText("");
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      api(`/notes/comments/${id}`, { method: "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    onError,
  });
  return (
    <section aria-label={words.title} className="flex flex-col gap-2 text-sm">
      <h3 className="font-semibold">{words.title}</h3>
      <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto">
        {query.data?.comments.map((comment) => (
          <li key={comment.id} className="flex items-start gap-2">
            <p className="min-w-0 flex-1 break-words">
              <span className="font-semibold">{comment.author.username}</span>{" "}
              {comment.body}
            </p>
            {comment.canDelete && (
              <button
                type="button"
                aria-label={words.remove(comment.author.username)}
                disabled={remove.isPending}
                onClick={() => remove.mutate(comment.id)}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {query.data && !query.data.comments.length && (
        <p className="text-muted">{words.empty}</p>
      )}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim() && !add.isPending) add.mutate(text.trim());
        }}
      >
        <Input
          value={text}
          maxLength={200}
          aria-label={words.write}
          placeholder={words.write}
          onChange={(event) => setText(event.target.value)}
        />
        <Button
          type="submit"
          variant="secondary"
          size="icon"
          aria-label={words.send}
          disabled={!text.trim()}
          pending={add.isPending}
        >
          <SendHorizontal className="size-5" aria-hidden="true" />
        </Button>
      </form>
    </section>
  );
}
