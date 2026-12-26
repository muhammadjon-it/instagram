"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { useEffect } from "react";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import type { ApiError } from "@/shared/api/client";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { refreshOwnPosts, usePost, useRetryPost } from "../api";
import { removeItem, resetCreate, useCreate } from "./createStore";
import { usePublish } from "./usePublish";
import { ScheduledDone } from "../options/Scheduled";

export function PublishStep() {
  const { postId } = useCreate();
  return (
    <div className="flex min-h-80 flex-col items-center justify-center gap-4 overflow-y-auto p-6 text-center md:min-h-[366px]">
      {postId ? <Processing id={postId} /> : <Uploading />}
    </div>
  );
}

function Uploading() {
  const t = useT();
  const { items, phase, error } = useCreate();
  const publish = usePublish();
  const total = items.reduce((sum, item) => sum + item.file.size, 0);
  const sent = items.reduce(
    (sum, item) => sum + item.file.size * item.progress,
    0,
  );
  const percent = total ? Math.floor((sent / total) * 100) : 0;
  const bad = items.filter((item) => item.error);
  if (phase !== "interrupted")
    return (
      <>
        <p role="status">
          {phase === "creating"
            ? t.posts.create.creating
            : t.posts.create.uploading}
        </p>
        <div
          role="progressbar"
          aria-label={t.posts.create.uploading}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2 w-full overflow-hidden rounded-full bg-surface"
        >
          <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-sm text-muted">{percent}%</p>
      </>
    );
  return (
    <>
      <p role="alert">
        {error
          ? errorText(t, { messageKey: error } as ApiError)
          : t.posts.create.interrupted}
      </p>
      <ul className="w-full text-left text-sm">
        {bad.map((item) => (
          <li key={item.key} className="flex items-center gap-2 py-1">
            <span className="min-w-0 flex-1 break-words">
              {item.file.name}:{" "}
              {errorText(t, { messageKey: item.error } as ApiError)}
            </span>
            {item.status === "rejected" && (
              <Button variant="secondary" onClick={() => removeItem(item.key)}>
                {t.posts.create.removeFile}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          size="profile"
          variant="secondary"
          onClick={() => useCreate.setState({ phase: "caption" })}
        >
          {t.common.back}
        </Button>
        <Button
          size="profile"
          disabled={items.some((item) => item.status === "rejected")}
          onClick={publish}
        >
          {t.common.retry}
        </Button>
      </div>
    </>
  );
}

function Processing({ id }: { id: string }) {
  const t = useT();
  const client = useQueryClient();
  const { data: post } = usePost(id);
  const retry = useRetryPost(id);
  const state = post?.state;
  useEffect(() => {
    if (state === "PUBLISHED") refreshOwnPosts(client);
  }, [state, client]);
  if (state === "PUBLISHED")
    return (
      <>
        <CircleCheck
          className="size-24 text-primary"
          strokeWidth={1}
          aria-hidden
        />
        <p role="status" className="text-xl font-bold">
          {t.posts.create.published}
        </p>
        <Button asChild size="profile">
          <SafeLink href={`/p/${id}`} onClick={resetCreate}>
            {t.posts.create.open}
          </SafeLink>
        </Button>
      </>
    );
  if (state === "SCHEDULED")
    return <ScheduledDone post={post!} onOpen={resetCreate} />;
  if (state === "FAILED")
    return (
      <>
        <p role="alert">{t.posts.failed}</p>
        <Button
          size="profile"
          pending={retry.isPending}
          onClick={() => retry.mutate()}
        >
          {t.common.retry}
        </Button>
      </>
    );
  return (
    <>
      <LoaderCircle className="size-10 animate-spin" aria-hidden />
      <p role="status">{t.posts.create.processing}</p>
    </>
  );
}
