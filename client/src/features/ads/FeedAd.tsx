"use client";

import { useEffect, useRef } from "react";
import { PostMenu } from "@/features/interactions/PostMenu";
import { postPath } from "@/features/posts/api";
import { PostCard } from "@/features/posts/PostCard";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import type { FeedAdItem } from "./api";

// Таблиғ дар лента бо нишонаи «Реклама» (R-232). Намоиш: ҳадди ақал нисфи он дар экран, 1 сония.
export function FeedAd({ ad }: { ad: FeedAdItem }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const observer = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (!entry.isIntersecting) return;
        timer = setTimeout(() => {
          observer.disconnect();
          // Намоиши ҳисобнашуда хонданро халал намерасонад.
          api(`/ads/${ad.id}/view`, { method: "POST", body: {} }).catch(
            () => {},
          );
        }, 1000);
      },
      { threshold: 0.5 },
    );
    observer.observe(ref.current!);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [ad.id]);
  return (
    <div ref={ref} data-ad={ad.id}>
      <p className="px-3 pt-3 text-xs font-semibold text-muted">
        {t.ads.label}
      </p>
      <PostCard
        post={ad.post}
        short
        header={<PostMenu post={ad.post} inFeed />}
      />
      <div className="px-3 pb-4">
        <Button asChild variant="secondary" size="profile" className="w-full">
          <SafeLink
            href={
              ad.goal === "VIEWS"
                ? postPath(ad.post)
                : `/${ad.post.author.username}`
            }
          >
            {t.ads.goals[ad.goal]}
          </SafeLink>
        </Button>
      </div>
    </div>
  );
}
