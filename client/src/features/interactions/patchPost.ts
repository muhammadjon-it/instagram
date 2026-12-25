import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { Post } from "@/features/posts/api";
import type { ContentItem, FollowStatus } from "@/features/profile/useProfile";

type Pages<Page> = InfiniteData<Page, string | null>;
type Change = (post: Post) => Post;

const mapPages = <Page>(
  data: Pages<Page> | undefined,
  change: (page: Page) => Page,
) => data && { ...data, pages: data.pages.map(change) };

// Як тағйир дар ҳамаи ҷойҳое, ки пост кушода аст: лента, саҳифаи пост, рӯйхатҳои Reels.
function patchAll(client: QueryClient, change: Change) {
  client.setQueriesData<Post>(
    { queryKey: ["post"] },
    (post) => post && change(post),
  );
  client.setQueryData<Pages<{ posts: Post[] }>>(["feed"], (data) =>
    mapPages(data, (page) => ({ ...page, posts: page.posts.map(change) })),
  );
  client.setQueriesData<Pages<{ reels: Post[] }>>(
    { queryKey: ["reels"] },
    (data) =>
      mapPages(data, (page) => ({ ...page, reels: page.reels.map(change) })),
  );
}
// Сервер номи дӯстонро танҳо дар рӯйхати Friends медиҳад, пас майдонҳои пешина мемонанд.
export const patchPost = (client: QueryClient, id: string, change: Change) =>
  patchAll(client, (post) =>
    post.id === id ? { ...post, ...change(post) } : post,
  );

// Тугмаи Follow дар ҳамаи Reel-ҳои ҳамон муаллиф якхела мемонад.
export const patchFollow = (
  client: QueryClient,
  authorId: string,
  followStatus: FollowStatus,
) =>
  patchAll(client, (post) =>
    post.authorId === authorId && post.reel
      ? { ...post, author: { ...post.author, followStatus } }
      : post,
  );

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
          item.id === id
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

// Қатъи обуна ё Mute: постҳои муаллиф аз лентаи кушода мераванд.
export const dropAuthor = (client: QueryClient, authorId: string) =>
  client.setQueryData<Pages<{ posts: Post[] }>>(["feed"], (data) =>
    mapPages(data, (page) => ({
      ...page,
      posts: page.posts.filter((post) => post.authorId !== authorId),
    })),
  );
