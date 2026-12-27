"use client";

import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { DANGER } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { formatAgo, formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  REASONS,
  useDecide,
  useReport,
  type File,
  type Reason,
  type Report,
} from "./api";
import { ReasonDialog } from "./ReasonDialog";

export function ReportView({
  target,
  onBack,
  onDone,
}: {
  target: string;
  onBack: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const { data, error, isFetching, refetch } = useReport(target);
  return (
    <div data-report className="flex min-h-full flex-col">
      <Button
        variant="ghost"
        onClick={onBack}
        className="m-2 h-11 self-start md:hidden"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
        {t.admin.back}
      </Button>
      {data ? (
        <Content report={data} onDone={onDone} />
      ) : error ? (
        <LoadError
          error={error}
          pending={isFetching}
          onRetry={() => refetch()}
        />
      ) : (
        <div role="status" aria-label={t.admin.loading} className="p-4 md:p-6">
          <Skeleton className="h-12 w-60 rounded-xl" />
          <Skeleton className="mt-4 h-80 rounded-2xl" />
        </div>
      )}
    </div>
  );
}

function Content({ report, onDone }: { report: Report; onDone: () => void }) {
  const t = useT();
  const { locale } = useLocale();
  const { id: me, timeZone } = useMe();
  const decide = useDecide();
  const [asking, setAsking] = useState<"HIDE" | "BAN" | null>(null);
  const { content, open } = report;
  const author = content?.author;
  const target = { kind: report.kind, targetId: report.targetId };
  const reasons = REASONS.filter((reason) => report.reasons[reason]).sort(
    (a, b) => report.reasons[b]! - report.reasons[a]!,
  );
  const canBan =
    author &&
    !author.isAdmin &&
    author.id !== me &&
    ["ACTIVE", "DEACTIVATED"].includes(author.state);
  const finish = {
    onSuccess() {
      setAsking(null);
      onDone();
    },
    onError: () => setAsking(null),
  };
  const confirm = (reason: Reason) =>
    decide.mutate(
      asking === "BAN"
        ? {
            action: "BAN",
            id: author!.id,
            reason,
            report: open ? target : undefined,
          }
        : { action: "HIDE", target, reason },
      finish,
    );
  return (
    <>
      <div className="grid flex-1 content-start gap-5 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          <div className="mb-4 flex items-center gap-3">
            <Avatar
              name={author?.username ?? "?"}
              mediaId={author?.avatarMediaId}
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-semibold">
                <span className="truncate">
                  {author?.username ?? t.admin.unknown}
                </span>
                {author?.state === "BANNED" && <Badge>{t.admin.banned}</Badge>}
              </p>
              <p className="text-sm text-muted">
                {t.admin.types[report.type]}
                {content &&
                  ` · ${formatDateTime(new Date(content.createdAt), locale, timeZone)}`}
              </p>
            </div>
            {content?.hidden && <Badge>{t.admin.hidden}</Badge>}
          </div>
          {!content ? (
            <p className="rounded-2xl bg-surface px-6 py-20 text-center text-muted">
              {t.admin.gone}
            </p>
          ) : (
            <>
              {content.media.length > 0 && <Files files={content.media} />}
              {(content.text || !content.media.length) && (
                <p
                  className={
                    content.media.length
                      ? "mt-3 text-sm break-words whitespace-pre-line"
                      : "rounded-2xl bg-surface p-6 text-lg break-words whitespace-pre-line"
                  }
                >
                  {content.text || t.admin.noText}
                </p>
              )}
              {report.kind === "MESSAGE" && (
                <p className="mt-2 text-xs text-muted">{t.admin.messageNote}</p>
              )}
            </>
          )}
        </div>
        <aside className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="report-reasons">
            <h2 id="report-reasons" className="mb-3 font-bold">
              {t.admin.reasons}
            </h2>
            <ul className="flex flex-col gap-3">
              {reasons.map((reason) => (
                <li key={reason} className="text-sm">
                  <span className="flex justify-between gap-2">
                    <span>{t.interactions.reasons[reason]}</span>
                    <span className="font-semibold">
                      {report.reasons[reason]}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="mt-1 block h-1.5 overflow-hidden rounded-full bg-secondary"
                  >
                    <span
                      className="block h-full rounded-full bg-danger"
                      style={{
                        width: `${(report.reasons[reason]! / report.count) * 100}%`,
                      }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="report-history">
            <h2 id="report-history" className="mb-3 font-bold">
              {t.admin.history}
            </h2>
            {report.history.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {report.history.map((row) => (
                  <li key={row.id}>
                    <span className="font-semibold">{row.adminName}</span>{" "}
                    {t.admin.actions[row.kind]}
                    {row.reason && ` (${t.interactions.reasons[row.reason]})`}
                    <span className="block text-xs text-muted">
                      {formatAgo(
                        new Date(row.createdAt),
                        locale,
                        undefined,
                        timeZone,
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{t.admin.noHistory}</p>
            )}
          </section>
        </aside>
      </div>
      {/* Дар телефон болои менюи поён меистад. */}
      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-line bg-bg p-3 max-md:bottom-(--nav) max-md:rounded-b-2xl md:px-6">
        {open && (
          <Button
            variant="secondary"
            size="profile"
            className="flex-1"
            disabled={decide.isPending}
            onClick={() => decide.mutate({ action: "DISMISS", target }, finish)}
          >
            {t.admin.dismiss}
          </Button>
        )}
        {open && content && !content.hidden && (
          <Button
            variant="danger"
            size="profile"
            className={`flex-1 ${DANGER}`}
            disabled={decide.isPending}
            onClick={() => setAsking("HIDE")}
          >
            {t.admin.hide}
          </Button>
        )}
        {content?.hidden && report.kind !== "MESSAGE" && (
          <Button
            size="profile"
            className="flex-1"
            pending={decide.isPending}
            onClick={() => decide.mutate({ action: "RESTORE", target })}
          >
            {t.admin.restore}
          </Button>
        )}
        {canBan && (
          <Button
            variant="outline"
            size="profile"
            className="flex-1 text-danger-ink"
            disabled={decide.isPending}
            onClick={() => setAsking("BAN")}
          >
            {t.admin.ban}
          </Button>
        )}
      </div>
      {asking && (
        <ReasonDialog
          title={
            asking === "BAN"
              ? t.admin.banTitle(author!.username)
              : t.admin.hideTitle
          }
          text={
            asking === "BAN"
              ? t.admin.banText
              : report.kind === "MESSAGE"
                ? t.admin.hideMessageText
                : t.admin.hideText
          }
          action={asking === "BAN" ? t.admin.ban : t.admin.hide}
          first={reasons[0]}
          pending={decide.isPending}
          onConfirm={confirm}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  );
}

export const Badge = ({ children }: { children: string }) => (
  <span className="shrink-0 rounded-full bg-danger/15 px-2.5 py-0.5 text-xs font-semibold text-danger-ink">
    {children}
  </span>
);

function Files({ files }: { files: File[] }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const file = files[index];
  const label = t.admin.slide(index + 1, files.length);
  const style = "max-h-[52dvh] w-full object-contain";
  return (
    <div className="relative flex min-h-60 items-center justify-center overflow-hidden rounded-2xl bg-black">
      {file.mimeType.startsWith("video/") ? (
        <video
          key={file.id}
          src={file.url}
          poster={file.poster ?? undefined}
          aria-label={label}
          controls
          playsInline
          className={style}
        />
      ) : file.mimeType.startsWith("audio/") ? (
        <audio
          key={file.id}
          src={file.url}
          aria-label={label}
          controls
          className="w-full p-6"
        />
      ) : (
        <img key={file.id} src={file.url} alt={label} className={style} />
      )}
      {file.text && (
        <span className="absolute inset-x-0 top-0 bg-black/60 p-3 text-sm text-white">
          {file.text}
        </span>
      )}
      {files.length > 1 && (
        <>
          <span className="absolute top-3 right-3 rounded-full bg-black/70 px-3 py-1 text-xs text-white">
            {index + 1}/{files.length}
          </span>
          {[-1, 1].map((step) => {
            const Icon = step < 0 ? ChevronLeft : ChevronRight;
            const to = index + step;
            if (!files[to]) return null;
            return (
              <button
                key={step}
                type="button"
                aria-label={t.admin.slide(to + 1, files.length)}
                onClick={() => setIndex(to)}
                className={`absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black ${step < 0 ? "left-3" : "right-3"}`}
              >
                <Icon className="size-6" aria-hidden="true" />
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}
