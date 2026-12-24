"use client";

import { Archive } from "lucide-react";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { useT } from "@/shared/i18n/LocaleProvider";
import { useArchive } from "./api";
import { PostTile, TILES } from "./PostTile";

// Баргардонидан ва ҳазф дар менюи худи пост ҳастанд.
export function ArchivePage() {
  const t = useT();
  const query = useArchive();
  const posts = query.data?.pages.flatMap((page) => page.posts);
  return (
    <div className="mx-auto w-full max-w-[935px] py-6 md:px-5">
      <h1 className="px-4 pb-4 text-xl font-bold md:px-0">
        {t.interactions.archiveTitle}
      </h1>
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
    </div>
  );
}
