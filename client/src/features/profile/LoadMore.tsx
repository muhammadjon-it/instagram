"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";

type Pages = {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => unknown;
};

// Вақте поёни рӯйхат наздик мешавад, саҳифаи баъдӣ худкор меояд.
export function LoadMore({ query }: { query: Pages }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError } = query;
  const ready = hasNextPage && !isFetchingNextPage && !isFetchNextPageError;
  const { fetchNextPage } = query;
  useEffect(() => {
    if (!ready || !ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && fetchNextPage(),
      { rootMargin: "300px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ready, fetchNextPage]);
  if (!hasNextPage) return null;
  return (
    <div ref={ref} className="flex h-16 items-center justify-center">
      {isFetchNextPageError ? (
        <Button variant="secondary" onClick={() => fetchNextPage()}>
          {t.common.retry}
        </Button>
      ) : (
        <LoaderCircle
          className="size-6 animate-spin text-muted"
          aria-label={t.profile.loading}
        />
      )}
    </div>
  );
}
