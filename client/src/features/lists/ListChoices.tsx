"use client";

import { usePeopleLists } from "./api";

// Рӯйхатҳои худӣ дар охири интихоби аудитория: Story, Note ва Instant (R-179).
export function ListChoices({
  name,
  value,
  onChoose,
}: {
  name: string; // ҳамон name-и радиоҳои болоӣ
  value: string | null;
  onChoose: (listId: string) => void;
}) {
  const { data } = usePeopleLists();
  return data?.lists.map((list) => (
    <label
      key={list.id}
      className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"
    >
      <input
        type="radio"
        name={name}
        checked={value === list.id}
        disabled={!list.count}
        onChange={() => onChoose(list.id)}
        className="size-5 accent-primary"
      />
      <span className="min-w-0 truncate">{list.name}</span>
      <span className="text-muted">{list.count}</span>
    </label>
  ));
}
