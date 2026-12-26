"use client";

import { Heart } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Post } from "@/features/posts/api";
import { useLikePost } from "./api";

const TAP = 300;
const SHOWN = 800;

// Ду пахши зуд ба акс: дил ва лайк. Лайки мавҷуда бекор намешавад. Дар видео пахши якум онро бозмедорад ва дуюм давом медиҳад.
export function DoubleTapLike({
  post,
  children,
}: {
  post: Post;
  children: ReactNode;
}) {
  const like = useLikePost(post);
  const last = useRef(0);
  const [heart, setHeart] = useState(0);
  useEffect(() => {
    if (!heart) return;
    const timer = setTimeout(() => setHeart(0), SHOWN);
    return () => clearTimeout(timer);
  }, [heart]);
  return (
    <div
      className="relative h-full"
      onClick={({ target, timeStamp }) => {
        if (
          !(target instanceof HTMLImageElement) &&
          !(target instanceof HTMLVideoElement)
        )
          return;
        const second = timeStamp - last.current < TAP;
        last.current = second ? 0 : timeStamp;
        if (!second) return;
        setHeart(timeStamp);
        if (!post.viewer.liked) like();
      }}
    >
      {children}
      {heart > 0 && (
        <span
          key={heart}
          data-heart
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          ref={(element) => {
            if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
              element?.animate(
                [
                  { transform: "scale(0)", opacity: 0 },
                  { transform: "scale(1.2)", opacity: 1, offset: 0.3 },
                  { transform: "scale(1)", opacity: 1, offset: 0.7 },
                  { transform: "scale(1)", opacity: 0 },
                ],
                SHOWN,
              );
          }}
        >
          <Heart className="size-24 fill-white text-white drop-shadow-lg" />
        </span>
      )}
    </div>
  );
}
