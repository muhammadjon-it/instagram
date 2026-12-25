"use client";

import { cn } from "cn";
import { Archive } from "lucide-react";
import { useState } from "react";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { StoryArchive } from "@/features/stories/StoryArchive";
import { useT } from "@/shared/i18n/LocaleProvider";
import { useArchive } from "./api";
import { PostTile, TILES } from "./PostTile";

// Баргардонидан ва ҳазф дар менюи худи пост ҳастанд.
export function ArchivePage() {
  const t = useT();
  const [tab, setTab] = useState<"posts" | "stories">("posts");
  return (
    <div className="mx-auto w-full max-w-[935px] py-6 md:px-5">
      <h1 className="px-4 pb-4 text-xl font-bold md:px-0">
        {t.interactions.archiveTitle}
      </h1>
      <div
        role="group"
        aria-label={t.interactions.archiveTitle}
        className="flex gap-2 px-4 pb-4 md:px-0"
      >
        {(["posts", "stories"] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            onClick={() => setTab(name)}
            className={cn(
              "h-9 rounded-full px-4 text-sm font-semibold",
              tab === name ? "bg-ink text-bg" : "bg-secondary hover:bg-line",
            )}
          >
            {t.stories.archive[name]}
          </button>
        ))}
      </div>
      {tab === "posts" ? <PostArchive /> : <StoryArchive />}
    </div>
  );
}

function PostArchive() {
  const t = useT();
  const query = useArchive();
  const posts = query.data?.pages.flatMap((page) => page.posts);
  return (
    <>
      {posts ? (
        posts.length ? (
          <ul className={TILES}>
            {posts.map((post) => (
              <li key={post.id}>
                <PostTile post={post} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon={Archive} title={t.interactions.archiveEmpty} />
        )
      ) : query.error ? (
        <LoadError
          error={query.error}
          pending={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : (
        <GridSkeleton />
      )}
      <LoadMore query={query} />
    </>
  );
}
