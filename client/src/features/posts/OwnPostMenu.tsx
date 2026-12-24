"use client";

import { Ellipsis } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import type { Post } from "./api";
import { DeletePost } from "./DeletePost";
import { EditCaption } from "./EditCaption";

export function OwnPostMenu({ post }: { post: Post }) {
  const t = useT();
  const router = useRouter();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const close = () => setDialog(null);
  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={t.posts.options}>
            <Ellipsis aria-hidden />
          </Button>
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem onSelect={() => setDialog("edit")}>{t.posts.edit}</MenuItem>
          <MenuItem
            className="text-danger-ink"
            onSelect={() => setDialog("delete")}
          >
            {t.posts.remove}
          </MenuItem>
        </MenuContent>
      </Menu>
      {dialog === "edit" && <EditCaption post={post} onClose={close} />}
      {dialog === "delete" && (
        <DeletePost
          id={post.id}
          onClose={close}
          onDeleted={() => router.replace(`/${post.author.username}`)}
        />
      )}
    </>
  );
}
