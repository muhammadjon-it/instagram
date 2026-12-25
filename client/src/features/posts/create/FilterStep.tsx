"use client";

import { cn } from "cn";
import { Tabs } from "radix-ui";
import { useT } from "@/shared/i18n/LocaleProvider";
import { changeItem, useCreate, type Item } from "./createStore";
import { LookPreview } from "./LookPreview";
import { canEdit, FILTERS, TUNES, type FilterName, type Look } from "./looks";

const tab =
  "h-11 flex-1 border-b border-line text-sm font-semibold text-muted transition-colors duration-150 hover:text-ink data-[state=active]:border-ink data-[state=active]:text-ink";
const panel = "min-h-0 flex-1 overflow-y-auto p-4";

export function FilterStep() {
  const t = useT();
  const item = useCreate(({ items, selected }) => items[selected]);
  return (
    <div className="flex min-h-0 flex-1 flex-col md:h-[480px] md:flex-none md:flex-row">
      <LookPreview />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col md:w-[340px] md:flex-none md:border-l md:border-line">
        {item && canEdit(item) ? (
          <Tabs.Root
            defaultValue="filters"
            className="flex min-h-0 flex-1 flex-col"
          >
            <Tabs.List
              aria-label={t.posts.create.look}
              className="flex shrink-0"
            >
              <Tabs.Trigger value="filters" className={tab}>
                {t.posts.create.filters}
              </Tabs.Trigger>
              <Tabs.Trigger value="adjust" className={tab}>
                {t.posts.create.adjust}
              </Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="filters" className={panel}>
              <Filters item={item} />
            </Tabs.Content>
            <Tabs.Content value="adjust" className={panel}>
              <Adjust item={item} />
            </Tabs.Content>
          </Tabs.Root>
        ) : (
          <p className="m-auto p-8 text-center text-sm text-muted">
            {t.posts.create.noLook}
          </p>
        )}
      </div>
    </div>
  );
}

const change = ({ key, look }: Item, part: Partial<Look>) =>
  changeItem(key, {
    look: { ...look, ...part },
    uploadKey: crypto.randomUUID(),
  });

const Filters = ({ item }: { item: Item }) => (
  <ul className="grid grid-cols-3 gap-x-3 gap-y-4">
    {(Object.keys(FILTERS) as FilterName[]).map((name) => {
      const active = item.look.filter === name;
      return (
        <li key={name}>
          <button
            type="button"
            aria-pressed={active}
            className={cn(
              "w-full text-center text-xs",
              active ? "font-semibold text-primary" : "text-muted",
            )}
            onClick={() => change(item, { filter: name })}
          >
            <img
              src={item.url}
              alt=""
              className={cn(
                "mb-1.5 aspect-square w-full rounded-md object-cover",
                active && "ring-2 ring-primary",
              )}
              style={{ filter: FILTERS[name] || undefined }}
            />
            {name}
          </button>
        </li>
      );
    })}
  </ul>
);

function Adjust({ item }: { item: Item }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      {TUNES.map((name) => (
        <label key={name} className="text-sm">
          <span className="flex justify-between">
            {t.posts.create[name]}
            <span aria-hidden="true" className="text-muted">
              {item.look[name]}
            </span>
          </span>
          <input
            type="range"
            min={-100}
            max={100}
            value={item.look[name]}
            className="h-11 w-full accent-ink"
            onChange={(event) =>
              change(item, { [name]: Number(event.target.value) })
            }
          />
        </label>
      ))}
    </div>
  );
}
