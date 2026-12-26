"use client";

import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { TopicPicker } from "@/features/explore/TopicPicker";
import type { Media } from "@/features/posts/api";
import { Thumb } from "@/features/posts/Thumb";
import { useT } from "@/shared/i18n/LocaleProvider";
import type { Topic } from "@/shared/i18n/topics";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Skeleton } from "@/shared/ui/skeleton";
import { showToast } from "@/shared/ui/toast";
import { GOALS, useCabinet, useCreateAd, type Goal } from "./api";

type Item = {
  id: string;
  media: Pick<Media, "url" | "mimeType" | "poster">[];
};
const MIN = 10;

// Тугмаи «Продвигать» барои маводи худ (R-231). Кӣ онро мебинад, ҷои истифода муайян мекунад.
export function PromoteButton({
  item,
  className,
}: {
  item: Item;
  className?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className={className} onClick={() => setOpen(true)}>
        {t.ads.promote}
      </Button>
      {open && <PromoteDialog item={item} onClose={() => setOpen(false)} />}
    </>
  );
}

function PromoteDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  const t = useT();
  const words = t.ads;
  const me = useMe();
  const { data } = useCabinet();
  const create = useCreateAd();
  const [goal, setGoal] = useState<Goal>("PROFILE");
  const [topics, setTopics] = useState<Topic[]>([]);
  const [days, setDays] = useState(7);
  const [budget, setBudget] = useState(100);
  const max = data?.balance ?? 0;
  const spend = Math.min(budget, max);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.promote} className="md:w-[460px]">
        {data ? (
          <form
            className="flex max-h-[80dvh] flex-col gap-4 overflow-y-auto p-5 text-sm"
            onSubmit={(event) => {
              event.preventDefault();
              create.mutate(
                { postId: item.id, goal, topics, days, budget: spend },
                {
                  onSuccess() {
                    showToast(words.started);
                    onClose();
                  },
                },
              );
            }}
          >
            <p className="rounded-xl bg-surface px-4 py-3 font-semibold">
              {words.demo}
            </p>
            <div className="flex items-center gap-3">
              {item.media[0] && (
                <Thumb media={item.media[0]} className="size-20 rounded-md" />
              )}
              <p className="min-w-0">
                <span className="block truncate font-semibold">
                  {me.username}
                </span>
                <span className="block text-muted">{words.label}</span>
                <span className="block text-link">{words.goals[goal]}</span>
              </p>
            </div>
            <fieldset className="flex flex-col">
              <legend className="font-semibold">{words.goal}</legend>
              {GOALS.map((value) => (
                <label
                  key={value}
                  className="flex min-h-11 cursor-pointer items-center gap-3"
                >
                  <input
                    type="radio"
                    name="ad-goal"
                    checked={value === goal}
                    onChange={() => setGoal(value)}
                    className="size-5 accent-primary"
                  />
                  {words.goals[value]}
                </label>
              ))}
            </fieldset>
            <div className="-mx-4">
              <TopicPicker
                title={words.topics}
                topics={topics}
                onChange={setTopics}
              />
            </div>
            <label className="flex flex-col gap-1">
              {words.days(days)}
              <input
                type="range"
                min={1}
                max={30}
                value={days}
                onChange={(event) => setDays(Number(event.target.value))}
                className="h-11 accent-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              {words.budget(spend)}
              <input
                type="range"
                min={MIN}
                max={Math.max(MIN, max)}
                step={10}
                value={spend}
                disabled={max < MIN}
                onChange={(event) => setBudget(Number(event.target.value))}
                className="h-11 accent-primary"
              />
              <span className="text-muted">{words.balance(max)}</span>
            </label>
            <p role="status" className="font-semibold">
              {words.estimate(Math.min(spend, data.audience * 3 * days))}
            </p>
            <Button
              type="submit"
              size="profile"
              disabled={max < MIN}
              pending={create.isPending}
            >
              {words.start}
            </Button>
          </form>
        ) : (
          <Skeleton className="m-5 h-60" />
        )}
      </DialogContent>
    </Dialog>
  );
}
