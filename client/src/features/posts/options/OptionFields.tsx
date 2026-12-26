"use client";

import { UserPlus, X } from "lucide-react";
import { useId, useState } from "react";
import { useMe } from "@/features/auth/session";
import { PeoplePicker } from "@/features/groups/PeoplePicker";
import { Toggle } from "@/features/profile/Toggle";
import { useT } from "@/shared/i18n/LocaleProvider";
import { fromZonedInput, toZonedInput, zoneName } from "@/shared/i18n/zoned";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Select } from "@/shared/ui/select";
import {
  MINUTE,
  timeProblem,
  type AudienceChoice,
  type Collaborator,
  type PostOptions,
} from "./values";

export function OptionFields({
  value,
  onChange,
}: {
  value: PostOptions;
  onChange: (change: Partial<PostOptions>) => void;
}) {
  const t = useT();
  const words = t.options;
  const { publishAt } = value;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <CollabField
        people={value.collaborators}
        onChange={(collaborators) => onChange({ collaborators })}
      />
      <Toggle
        label={words.ai}
        checked={value.aiLabel}
        onChange={(aiLabel) => onChange({ aiLabel })}
      />
      <AudienceField
        value={value.audience}
        onChange={(audience) => onChange({ audience })}
      />
      <Toggle
        label={words.schedule}
        checked={publishAt !== null}
        onChange={(on) =>
          onChange({
            publishAt: on
              ? new Date(Date.now() + 60 * MINUTE).toISOString()
              : null,
          })
        }
      />
      {publishAt !== null && (
        <TimeField
          value={publishAt}
          onChange={(publishAt) => onChange({ publishAt })}
        />
      )}
    </div>
  );
}

export function AudienceField({
  value,
  onChange,
}: {
  value: AudienceChoice;
  onChange: (value: AudienceChoice) => void;
}) {
  const words = useT().options;
  return (
    <label className="flex min-h-11 flex-wrap items-center justify-between gap-2">
      {words.audience}
      <Select
        value={value}
        onChange={(event) => onChange(event.target.value as AudienceChoice)}
      >
        {(Object.keys(words.audiences) as AudienceChoice[]).map((name) => (
          <option key={name} value={name}>
            {words.audiences[name]}
          </option>
        ))}
      </Select>
    </label>
  );
}

// Вақт бо минтақаи Settings навишта мешавад, ба сервер UTC меравад (R-131).
export function TimeField({
  value,
  onChange,
}: {
  value: string;
  onChange: (publishAt: string) => void;
}) {
  const words = useT().options;
  const { timeZone } = useMe();
  const id = useId();
  const [text, setText] = useState(() =>
    value ? toZonedInput(new Date(value), timeZone) : "",
  );
  const problem = timeProblem(value);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id}>{words.when}</label>
      <Input
        id={id}
        type="datetime-local"
        value={text}
        aria-invalid={Boolean(problem)}
        aria-describedby={`${id}-note`}
        onChange={(event) => {
          setText(event.target.value);
          onChange(
            fromZonedInput(event.target.value, timeZone)?.toISOString() ?? "",
          );
        }}
      />
      <p
        id={`${id}-note`}
        role={problem ? "alert" : undefined}
        className={problem ? "text-danger-ink" : "text-xs text-muted"}
      >
        {problem ? words[problem] : words.zone(zoneName(timeZone))}
      </p>
    </div>
  );
}

const MAX_COLLABORATORS = 5;
export function CollabField({
  people,
  onChange,
}: {
  people: Collaborator[];
  onChange: (people: Collaborator[]) => void;
}) {
  const t = useT();
  const words = t.options;
  const me = useMe();
  const [open, setOpen] = useState(false);
  return (
    <section aria-label={words.collab} className="flex flex-col gap-1">
      {people.length < MAX_COLLABORATORS && (
        <Button
          variant="ghost"
          size="default"
          className="self-start"
          onClick={() => setOpen(true)}
        >
          <UserPlus className="size-4" aria-hidden="true" />
          {words.collabAdd}
        </Button>
      )}
      {people.length > 0 && (
        <ul>
          {people.map((person) => (
            <li key={person.id} className="flex min-h-11 items-center gap-3">
              <Avatar
                name={person.username}
                mediaId={person.avatarMediaId}
                className="size-8 text-xs"
              />
              <span className="min-w-0 flex-1 truncate font-semibold">
                {person.username}
              </span>
              {person.status === "PENDING" && (
                <span className="text-xs text-muted">
                  {words.collabPending}
                </span>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={words.collabRemove(person.username)}
                onClick={() => onChange(people.filter((one) => one !== person))}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">{words.collabHint}</p>
      {open && (
        <PeoplePicker
          title={words.collabAdd}
          action={words.invite}
          min={1}
          max={MAX_COLLABORATORS - people.length}
          limit={words.collabLimit}
          except={[me.id, ...people.map((one) => one.id)]}
          pending={false}
          onSubmit={(_, __, chosen) => {
            onChange([
              ...people,
              ...chosen.map((one) => ({
                id: one.id,
                username: one.username,
                displayName: one.displayName,
                avatarMediaId: one.avatarMediaId,
                status: "PENDING" as const,
              })),
            ]);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}

export function AltField({
  label,
  value,
  src,
  max = 200,
  onChange,
}: {
  label: string;
  max?: number;
  value: string;
  src: string;
  onChange: (text: string) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <img src={src} alt="" className="size-11 shrink-0 rounded object-cover" />
      <Input
        value={value}
        maxLength={max}
        aria-label={label}
        placeholder={label}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
