"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useMe } from "@/features/auth/session";
import { useFail } from "@/features/interactions/api";
import { patchPost } from "@/features/interactions/patchPost";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import { refreshOwnPosts, type Post } from "../api";

export function useCollabAnswer(post: Post) {
  const t = useT();
  const me = useMe();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (accept: boolean) =>
      api(`/posts/${post.id}/collaboration`, {
        method: accept ? "PUT" : "DELETE",
      }),
    onSuccess(_, accept) {
      patchPost(client, post.id, (old) => ({
        ...old,
        collaborators: accept
          ? old.collaborators.map((one) =>
              one.id === me.id ? { ...one, status: "ACCEPTED" as const } : one,
            )
          : old.collaborators.filter((one) => one.id !== me.id),
      }));
      showToast(accept ? t.options.collabJoined : t.options.collabLeft);
      return refreshOwnPosts(client);
    },
    onError: useFail(),
  });
}
export const useOwnCollab = (post: Post) => {
  const { id } = useMe();
  return post.collaborators.find((one) => one.id === id)?.status;
};

// Даъват танҳо ба худи даъватшуда намоён аст (018-AC1).
export function CollabInvite({ post }: { post: Post }) {
  const words = useT().options;
  const answer = useCollabAnswer(post);
  if (useOwnCollab(post) !== "PENDING") return null;
  return (
    <div
      role="group"
      aria-label={words.collab}
      className="mx-3.5 mb-2 flex flex-wrap items-center gap-2 rounded-xl bg-surface p-3 text-sm"
    >
      <p className="min-w-40 flex-1">
        {words.collabInvite(post.author.username)}
      </p>
      <Button disabled={answer.isPending} onClick={() => answer.mutate(true)}>
        {words.accept}
      </Button>
      <Button
        variant="secondary"
        disabled={answer.isPending}
        onClick={() => answer.mutate(false)}
      >
        {words.decline}
      </Button>
    </div>
  );
}

// «ва vali» ё «ва боз 2 нафар» баъди номи муаллиф (018-AC2).
export function CoAuthors({ post }: { post: Post }) {
  const words = useT().options;
  const people = post.collaborators.filter((one) => one.status === "ACCEPTED");
  if (!people.length) return null;
  return (
    <span className="min-w-0 truncate">
      {words.and}{" "}
      <SafeLink
        href={`/${people[0].username}`}
        className="font-semibold hover:opacity-60"
      >
        {people[0].username}
      </SafeLink>
      {people.length > 1 && ` ${words.others(people.length - 1)}`}
    </span>
  );
}

export function AiLabel({ className = "" }: { className?: string }) {
  const words = useT().options;
  return (
    <span className={`flex min-h-6 items-center gap-1 ${className}`}>
      <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
      {words.ai}
    </span>
  );
}
