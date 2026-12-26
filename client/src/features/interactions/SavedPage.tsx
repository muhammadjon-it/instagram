"use client";

import { Bookmark, Ellipsis, Folder, Music2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { formatCount } from "@/features/profile/format";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { api } from "@/shared/api/client";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { SafeLink } from "@/shared/ui/SafeLink";
import {
  useCollectionAction,
  useCollections,
  useFail,
  useSaves,
  type Collection,
} from "./api";
import { startProgress } from "@/shared/ui/NavProgress";
import { CollectionDialog } from "./CollectionDialog";
import { CollectionInvites, MembersDialog } from "./Members";
import { PostTile, TILES } from "./PostTile";

const PAGE = "mx-auto w-full max-w-[935px] px-0 py-6 md:px-5";

export function SavedPage() {
  const t = useT();
  const { locale } = useLocale();
  const { data } = useCollections();
  const [adding, setAdding] = useState(false);
  const collections = data?.collections.filter((one) => one.role !== "INVITED");
  return (
    <div className={PAGE}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-0">
        <h1 className="text-xl font-bold">{t.interactions.savedTitle}</h1>
        <Button variant="secondary" onClick={() => setAdding(true)}>
          {t.interactions.newCollection}
        </Button>
      </div>
      <SafeLink
        href="/saved/audio"
        className="mx-4 mt-5 flex min-h-13 items-center gap-3 rounded-xl border border-line p-3 text-sm font-semibold hover:bg-surface md:mx-0"
      >
        <Music2 aria-hidden="true" className="size-6 shrink-0" />
        {t.reels.audio.savedTitle}
      </SafeLink>
      <CollectionInvites collections={data?.collections ?? []} />
      {Boolean(collections?.length) && (
        <ul
          aria-label={t.interactions.collections}
          className="grid grid-cols-2 gap-2 px-4 pt-2 md:grid-cols-3 md:px-0"
        >
          {collections?.map(({ id, name, count, memberCount }) => (
            <li key={id}>
              <SafeLink
                href={`/saved/${id}`}
                className="flex min-h-16 items-center gap-3 rounded-xl border border-line p-3 hover:bg-surface"
              >
                <Folder aria-hidden="true" className="size-6 shrink-0" />
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-semibold">{name}</span>
                  <span className="text-muted">
                    {t.interactions.postCount(formatCount(count, locale))}
                    {memberCount > 0 && ` · ${t.options.shared}`}
                  </span>
                </span>
              </SafeLink>
            </li>
          ))}
        </ul>
      )}
      <h2 className="px-4 pt-6 pb-3 font-semibold md:px-0">
        {t.interactions.allPosts}
      </h2>
      <SavedGrid />
      {adding && <CollectionDialog onClose={() => setAdding(false)} />}
    </div>
  );
}

export function CollectionPage({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const { data } = useCollections();
  const [dialog, setDialog] = useState<"rename" | "remove" | "members" | null>(
    null,
  );
  const remove = useCollectionAction<Collection>(
    (collection) => api(`/collections/${collection.id}`, { method: "DELETE" }),
    useFail(),
  );
  const collection = data?.collections.find(
    (one) => one.id === id && one.role !== "INVITED",
  );
  const close = () => setDialog(null);
  return (
    <div className={PAGE}>
      <div className="flex min-h-11 items-center justify-between gap-3 px-4 pb-4 md:px-0">
        <h1 className="min-w-0 truncate text-xl font-bold">
          {collection?.name ?? t.interactions.collections}
        </h1>
        {collection && (
          <Menu>
            <MenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t.interactions.collectionOptions}
              >
                <Ellipsis aria-hidden="true" />
              </Button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem onSelect={() => setDialog("members")}>
                {t.options.members}
              </MenuItem>
              {collection.role === "OWNER" && (
                <>
                  <MenuItem onSelect={() => setDialog("rename")}>
                    {t.interactions.rename}
                  </MenuItem>
                  <MenuItem
                    className="text-danger-ink"
                    onSelect={() => setDialog("remove")}
                  >
                    {t.interactions.removeCollection}
                  </MenuItem>
                </>
              )}
            </MenuContent>
          </Menu>
        )}
      </div>
      <SavedGrid collectionId={id} />
      {collection && dialog === "members" && (
        <MembersDialog collection={collection} onClose={close} />
      )}
      {collection && dialog === "rename" && (
        <CollectionDialog collection={collection} onClose={close} />
      )}
      {collection && dialog === "remove" && (
        <ConfirmDialog
          title={t.interactions.removeCollectionTitle}
          text={t.interactions.removeCollectionHint}
          action={t.interactions.remove}
          danger
          pending={remove.isPending}
          onClose={close}
          onConfirm={() =>
            remove.mutate(collection, {
              onSuccess() {
                startProgress("/saved");
                router.replace("/saved");
              },
              onError: close,
            })
          }
        />
      )}
    </div>
  );
}

// Дар профил (бахши Saved) низ истифода мешавад.
export function SavedGrid({ collectionId }: { collectionId?: string }) {
  const t = useT();
  const query = useSaves(collectionId);
  const remove = useCollectionAction(
    (postId: string) =>
      api(
        collectionId
          ? `/collections/${collectionId}/posts/${postId}`
          : `/saves/${postId}`,
        { method: "DELETE" },
      ),
    useFail(),
  );
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <GridSkeleton />
    );
  const items = query.data.pages.flatMap((page) => page.items);
  if (!items.length)
    return (
      <Empty
        icon={Bookmark}
        title={
          collectionId
            ? t.interactions.collectionEmpty
            : t.interactions.savedEmpty
        }
      >
        {t.interactions.savedHint}
      </Empty>
    );
  return (
    <>
      <ul className={TILES} aria-label={t.interactions.savedTitle}>
        {items.map(({ postId, post, canRemove }) => (
          <li key={postId}>
            {post ? (
              <PostTile post={post} />
            ) : (
              <div className="flex aspect-3/4 flex-col items-center justify-center gap-2 bg-surface p-2 text-center text-xs text-muted">
                <p>{t.interactions.lost}</p>
                {canRemove && (
                  <button
                    type="button"
                    disabled={remove.isPending}
                    className="min-h-8 font-semibold text-ink underline"
                    onClick={() => remove.mutate(postId)}
                  >
                    {t.interactions.removeSaved}
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
    </>
  );
}
