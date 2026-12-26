"use client";

import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { EDIT_MS, EditComment } from "./EditComment";
import { ReportDialog } from "./ReportDialog";
import { useDeleteComment, useManageComment, type Comment } from "./api";

export function CommentMenu({
  comment,
  isPostAuthor,
}: {
  comment: Comment;
  isPostAuthor: boolean;
}) {
  const me = useMe();
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const remove = useDeleteComment(comment);
  const manage = useManageComment(comment);
  const { pinned, pending, parentId, canDelete, author } = comment;
  return (
    <>
      <Menu
        onOpenChange={(open) =>
          open &&
          setCanEdit(
            author.id === me.id &&
              Date.now() - Date.parse(comment.createdAt) < EDIT_MS,
          )
        }
      >
        <MenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.interactions.commentOptions(author.username)}
          >
            <Ellipsis aria-hidden="true" className="size-4" />
          </Button>
        </MenuTrigger>
        <MenuContent align="end">
          {isPostAuthor && !parentId && !pending && (
            <MenuItem onSelect={() => manage.mutate({ pinned: !pinned })}>
              {pinned ? t.interactions.unpin : t.interactions.pin}
            </MenuItem>
          )}
          {canEdit && (
            <MenuItem onSelect={() => setEditing(true)}>
              {t.postTools.editComment}
            </MenuItem>
          )}
          {author.id !== me.id && (
            <MenuItem onSelect={() => setReporting(true)}>
              {t.interactions.report}
            </MenuItem>
          )}
          {canDelete && (
            <MenuItem
              className="text-danger-ink"
              onSelect={() => setAsking(true)}
            >
              {t.interactions.remove}
            </MenuItem>
          )}
        </MenuContent>
      </Menu>
      {editing && (
        <EditComment comment={comment} onClose={() => setEditing(false)} />
      )}
      {reporting && (
        <ReportDialog
          kind="COMMENT"
          targetId={comment.id}
          onClose={() => setReporting(false)}
        />
      )}
      {asking && (
        <ConfirmDialog
          title={t.interactions.removeTitle}
          text={t.interactions.removeHint}
          action={t.interactions.remove}
          danger
          pending={remove.isPending}
          onConfirm={() =>
            remove.mutate(undefined, { onSettled: () => setAsking(false) })
          }
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}
