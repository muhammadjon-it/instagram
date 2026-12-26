import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { Post } from "@/features/posts/api";
import type { ContentItem, FollowStatus } from "@/features/profile/useProfile";

type Pages<Page> = InfiniteData<Page, string | null>;
type Change = (post: Post) => Post;

const mapPages = <Page>(
  data: Pages<Page> | undefined,
  change: (page: Page) => Page,
) => data && { ...data, pages: data.pages.map(change) };

// Як тағйир дар ҳамаи ҷойҳое, ки пост кушода аст: лента, саҳифаи пост, шабакаи профил.
export function patchPost(client: QueryClient, id: string, change: Change) {
  const patch = (post: Post) => (post.id === id ? change(post) : post);
  client.setQueryData<Post>(["post", id], (post) => post && patch(post));
  client.setQueryData<Pages<{ posts: Post[] }>>(["feed"], (data) =>
    mapPages(data, (page) => ({ ...page, posts: page.posts.map(patch) })),
  );
}

export function patchLike(
  client: QueryClient,
  id: string,
  liked: boolean,
  step: number,
) {
  patchPost(client, id, (post) => ({
    ...post,
    viewer: { ...post.viewer, liked },
    likeCount: post.likeCount === null ? null : post.likeCount + step,
  }));
  client.setQueriesData<Pages<{ items: ContentItem[] }>>(
    { queryKey: ["profile-content"] },
    (data) =>
      mapPages(data, (page) => ({
        ...page,
        items: page.items.map((item) =>
          item.id === id && item.kind === "posts"
            ? {
                ...item,
                liked,
                likeCount:
                  typeof item.likeCount === "number"
                    ? item.likeCount + step
                    : item.likeCount,
              }
            : item,
        ),
      })),
  );
}

// Обуна ба ҳисоби тавсияшуда: пост ва сатри панел дар ҷояшон мемонанд, танҳо тугма иваз мешавад (012-AC6, 012-AC9).
export function patchFollow(
  client: QueryClient,
  id: string,
  followStatus: FollowStatus,
) {
  client.setQueryData<Pages<{ posts: Post[] }>>(["feed"], (data) =>
    mapPages(data, (page) => ({
      ...page,
      posts: page.posts.map((post) =>
        post.suggested && post.authorId === id
          ? { ...post, followStatus }
          : post,
      ),
    })),
  );
  client.setQueryData<{ accounts: { id: string }[] }>(
    ["suggestions"],
    (data) =>
      data && {
        accounts: data.accounts.map((row) =>
          row.id === id ? { ...row, followStatus } : row,
        ),
      },
  );
}

// Қатъи обуна ё Mute: постҳои муаллиф аз лентаи кушода мераванд.
export const dropAuthor = (client: QueryClient, authorId: string) =>
  client.setQueryData<Pages<{ posts: Post[] }>>(["feed"], (data) =>
    mapPages(data, (page) => ({
      ...page,
      posts: page.posts.filter((post) => post.authorId !== authorId),
    })),
  );
