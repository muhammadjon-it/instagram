"use client";

import { cn } from "cn";
import {
  CircleHelp,
  Eye,
  LoaderCircle,
  LogOut,
  MessageCircle,
  MessageCircleOff,
  Mic,
  MicOff,
  Send,
  UserPlus,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { clock } from "@/features/calls/clock";
import { SharePanel } from "@/features/direct/SharePanel";
import { useFail } from "@/features/interactions/api";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import { useLiveAction, useLiveInfo, type Live } from "./api";
import { openCamera, useCamera } from "./camera";
import { LiveBadge } from "./LiveBadge";
import { LiveChat, ROUND } from "./LiveChat";
import { LiveHearts } from "./LiveHearts";
import { PeoplePanel, QuestionsPanel } from "./LivePanels";
import { LiveStage } from "./LiveStage";
import {
  endLive,
  enterLive,
  leaveLive,
  toggleMine,
  useLiveRoom,
} from "./session";

const WARN_MS = 5 * 60_000;

// Экрани пурра болои меню: дар эфир тасодуфан ба саҳифаи дигар гузаштан мумкин нест.
const Screen = ({ children }: { children: ReactNode }) => (
  <div className="fixed inset-0 z-50 flex flex-col bg-[#0c1014] text-white">
    {children}
  </div>
);
const Message = ({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: ReactNode;
}) => (
  <Screen>
    <div
      role="status"
      className="m-auto flex max-w-100 flex-col items-center gap-4 p-6 text-center"
    >
      <h1 className="text-xl font-bold">{title}</h1>
      {text && <p className="text-sm">{text}</p>}
      {children}
    </div>
  </Screen>
);
function HomeLink() {
  const t = useT();
  return (
    <Button asChild size="profile">
      <SafeLink href="/">{t.live.toHome}</SafeLink>
    </Button>
  );
}

export function LivePage({ id }: { id: string }) {
  const t = useT();
  const me = useMe();
  const router = useRouter();
  const { data, error, refetch, isFetching } = useLiveInfo(id);
  const { phase, live, id: entered } = useLiveRoom();
  const [agreed, setAgreed] = useState<string[]>([]); // меҳмонони Block-дор, ки корбар бо онҳо розӣ шуд
  const ready = data && !data.ended;
  const current = entered === id ? (live ?? data) : data;
  const strangers = (current?.guests ?? []).filter(
    (guest) =>
      guest.blocked && guest.status === "JOINED" && !agreed.includes(guest.id),
  );
  const mayEnter = Boolean(ready) && !strangers.length;

  useEffect(() => {
    if (mayEnter && useLiveRoom.getState().id !== id) enterLive(id, me.id);
  }, [mayEnter, id, me.id]);
  useEffect(() => leaveLive, []);
  // Эфир худаш тамом шуд: натиҷаро пахшкунанда аз сервер мегирад.
  const ended = phase === "ended" && entered === id;
  const needStats = ended && data?.isHost && !live?.stats;
  useEffect(() => {
    if (needStats) void refetch();
  }, [needStats, refetch]);

  if (!data) {
    if (!error)
      return (
        <Message title={t.live.joining}>
          <LoaderCircle className="size-8 animate-spin" aria-hidden="true" />
        </Message>
      );
    if ((error as ApiError).status === 403)
      return (
        <Message title={t.live.unavailable}>
          <HomeLink />
        </Message>
      );
    return (
      <Message title={t.live.failed}>
        <Button pending={isFetching} onClick={() => refetch()}>
          {t.common.retry}
        </Button>
      </Message>
    );
  }
  if (data.ended || ended) return <Ended live={live?.stats ? live : data} />;
  const warning = strangers.length > 0 && (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#0c1014] p-6 text-center">
      <h1 className="text-lg font-bold">{t.live.warnTitle}</h1>
      <p className="text-sm">
        {t.live.warnHint(strangers.map((row) => row.username).join(", "))}
      </p>
      <Button
        size="profile"
        onClick={() =>
          setAgreed((old) => [...old, ...strangers.map((row) => row.id)])
        }
      >
        {t.live.goOn}
      </Button>
      <Button
        size="profile"
        variant="secondary"
        onClick={() => router.replace("/")}
      >
        {t.live.exit}
      </Button>
    </div>
  );
  if (entered !== id) return <Screen>{warning}</Screen>;
  const retry = (
    <Button size="profile" onClick={() => enterLive(id, me.id)}>
      {t.common.retry}
    </Button>
  );
  if (phase === "failed")
    return (
      <Message title={t.live.failed}>
        {retry}
        <HomeLink />
      </Message>
    );
  if (phase === "full")
    return (
      <Message title={t.live.full} text={t.live.fullHint}>
        {retry}
        <HomeLink />
      </Message>
    );
  if (phase === "removed" || phase === "elsewhere" || phase === "unavailable")
    return (
      <Message title={t.live[phase]}>
        <HomeLink />
      </Message>
    );
  return <Room live={current ?? data} warning={warning} />;
}

function Ended({ live }: { live: Live }) {
  const t = useT();
  if (!live.isHost)
    return (
      <Message title={t.live.ended}>
        <HomeLink />
      </Message>
    );
  return (
    <Message title={t.live.stats}>
      {live.stats && (
        <dl className="grid w-full grid-cols-3 gap-4">
          {(
            [
              [t.live.duration, clock(live.stats.durationMs)],
              [t.live.uniqueViewers, live.stats.viewers],
              [t.live.hearts, live.stats.hearts],
            ] as const
          ).map(([name, value]) => (
            <div key={name} className="flex flex-col-reverse gap-1">
              <dt className="text-xs text-white/75">{name}</dt>
              <dd className="text-xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <Button asChild size="profile" variant="secondary">
        <SafeLink href="/archive/live">{t.live.toArchive}</SafeLink>
      </Button>
      <HomeLink />
    </Message>
  );
}

function useElapsed(startedAt: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, now - Date.parse(startedAt));
}

function Room({ live, warning }: { live: Live; warning: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const { phase, count, mutedByHost } = useLiveRoom();
  const problem = useCamera((state) => state.problem);
  const [panel, setPanel] = useState<
    "people" | "questions" | "share" | "end" | null
  >(null);
  const close = () => setPanel(null);
  const elapsed = useElapsed(live.startedAt);
  const soon = live.isHost && elapsed > live.maxMs - WARN_MS;
  const onStage = live.isHost || live.myGuest === "JOINED";
  useEffect(() => {
    if (mutedByHost) showToast(t.live.mutedByHost);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mutedByHost]);
  // Пахшкунанда табро нохост намепӯшад.
  useEffect(() => {
    if (!live.isHost) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [live.isHost]);

  const status =
    phase === "joining"
      ? t.live.joining
      : phase === "reconnecting"
        ? t.live.reconnecting
        : live.hostLost && !live.isHost
          ? t.live.hostLost
          : null;
  const canShare = live.isHost || live.audience === "ALL";
  const shareButton = canShare && (
    <button
      type="button"
      aria-label={t.live.share}
      className={ROUND}
      onClick={() => setPanel("share")}
    >
      <Send className="size-5" aria-hidden="true" />
    </button>
  );
  return (
    <Screen>
      <div className="relative flex min-h-0 flex-1 justify-center md:gap-4 md:p-4">
        <div className="relative h-full w-full overflow-hidden md:aspect-9/16 md:w-auto md:rounded-2xl">
          <LiveStage live={live} covered={Boolean(warning)} />
          <LiveHearts />
          <header className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 bg-linear-to-b from-black/65 to-transparent p-3">
            <Avatar
              name={live.host.username}
              mediaId={live.host.avatarMediaId}
              className="size-9"
            />
            <div className="min-w-0 flex-1 text-sm">
              <h1 className="truncate font-semibold">{live.host.username}</h1>
              {live.title && <p className="truncate">{live.title}</p>}
            </div>
            <LiveBadge />
            {live.isHost ? (
              <button
                type="button"
                aria-label={t.live.viewers(count)}
                className="flex h-7 items-center gap-1 rounded-md bg-black/50 px-2 text-xs font-semibold"
                onClick={() => setPanel("people")}
              >
                <Eye className="size-4" aria-hidden="true" />
                {count}
              </button>
            ) : (
              <span
                role="img"
                aria-label={t.live.viewers(count)}
                className="flex h-7 items-center gap-1 rounded-md bg-black/50 px-2 text-xs font-semibold"
              >
                <Eye className="size-4" aria-hidden="true" />
                {count}
              </span>
            )}
            {live.isHost ? (
              <Button
                variant="danger"
                className="bg-[#c7253a]"
                onClick={() => setPanel("end")}
              >
                {t.live.end}
              </Button>
            ) : (
              <button
                type="button"
                aria-label={t.live.close}
                className={ROUND}
                onClick={() => router.replace("/")}
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            )}
          </header>
          {(status || soon || (onStage && problem)) && (
            <div
              role="status"
              className="absolute inset-x-4 top-18 z-10 rounded-xl bg-black/75 p-3 text-center text-sm"
            >
              {status ?? (problem ? t.live.problem[problem] : t.live.soonEnd)}
              {!status && problem && (
                <Button
                  className="mt-2"
                  onClick={() =>
                    void openCamera().then(
                      (stream) => stream && enterLive(live.id, live.host.id),
                    )
                  }
                >
                  {t.common.retry}
                </Button>
              )}
            </div>
          )}
          {warning}
        </div>
        <aside
          className={cn(
            "absolute inset-x-0 bottom-0 z-10 flex min-h-0 flex-col gap-2 bg-linear-to-t from-black/80 to-transparent p-3 md:static md:w-90 md:bg-none",
            warning && "hidden",
          )}
        >
          <GuestBar live={live} />
          <div className="min-h-0 md:flex-1">
            <LiveChat live={live} extra={shareButton} />
          </div>
          {onStage && (
            <Controls
              live={live}
              elapsed={elapsed}
              onPeople={() => setPanel("people")}
              onQuestions={() => setPanel("questions")}
            />
          )}
        </aside>
      </div>
      {panel === "people" && <PeoplePanel live={live} onClose={close} />}
      {panel === "questions" && <QuestionsPanel live={live} onClose={close} />}
      {panel === "share" && (
        <SharePanel
          card={{ kind: "LIVE", id: live.id }}
          path={`/live/${live.id}`}
          onClose={close}
        />
      )}
      {panel === "end" && <EndDialog live={live} onClose={close} />}
    </Screen>
  );
}

function EndDialog({ live, onClose }: { live: Live; onClose: () => void }) {
  const t = useT();
  const fail = useFail();
  const [pending, setPending] = useState(false);
  return (
    <ConfirmDialog
      title={t.live.endTitle}
      text={t.live.endHint}
      action={t.live.end}
      danger
      pending={pending}
      onConfirm={() => {
        setPending(true);
        endLive(() =>
          api<Live>(`/live/${live.id}/end`, { method: "POST" }),
        ).catch((error: ApiError) => {
          setPending(false);
          fail(error);
        });
      }}
      onClose={onClose}
    />
  );
}

function Controls({
  live,
  elapsed,
  onPeople,
  onQuestions,
}: {
  live: Live;
  elapsed: number;
  onPeople: () => void;
  onQuestions: () => void;
}) {
  const t = useT();
  const me = useMe();
  const action = useLiveAction(live.id);
  const { muted, cameraOff } = useLiveRoom();
  return (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        aria-label={muted ? t.live.micOn : t.live.micOff}
        className={ROUND}
        onClick={() => toggleMine("audio")}
      >
        {muted ? (
          <MicOff className="size-5" aria-hidden="true" />
        ) : (
          <Mic className="size-5" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        aria-label={cameraOff ? t.live.cameraOn : t.live.cameraOff}
        className={ROUND}
        onClick={() => toggleMine("video")}
      >
        {cameraOff ? (
          <VideoOff className="size-5" aria-hidden="true" />
        ) : (
          <Video className="size-5" aria-hidden="true" />
        )}
      </button>
      {live.isHost ? (
        <>
          <button
            type="button"
            aria-label={t.live.inviteTitle}
            className={ROUND}
            onClick={onPeople}
          >
            <UserPlus className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t.live.questions}
            className={ROUND}
            onClick={onQuestions}
          >
            <CircleHelp className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={
              live.commentsOff ? t.live.turnCommentsOn : t.live.turnCommentsOff
            }
            className={ROUND}
            onClick={() =>
              action.mutate({ body: { commentsOff: !live.commentsOff } })
            }
          >
            {live.commentsOff ? (
              <MessageCircleOff className="size-5" aria-hidden="true" />
            ) : (
              <MessageCircle className="size-5" aria-hidden="true" />
            )}
          </button>
          <span className="ml-auto text-sm tabular-nums">{clock(elapsed)}</span>
        </>
      ) : (
        <button
          type="button"
          className="flex h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold hover:bg-white/25"
          onClick={() =>
            action.mutate({
              path: `/guests/${me.id}`,
              body: { status: "LEFT" },
            })
          }
        >
          <LogOut className="size-4" aria-hidden="true" />
          {t.live.leaveStage}
        </button>
      )}
    </div>
  );
}

// Даъват ва дархостҳо (015-AC19). Камера танҳо баъди розигии худи шахс кушода мешавад.
function GuestBar({ live }: { live: Live }) {
  const t = useT();
  const me = useMe();
  const action = useLiveAction(live.id);
  const set = (accountId: string, status: string) =>
    action.mutate({ path: `/guests/${accountId}`, body: { status } });
  const box =
    "flex flex-wrap items-center gap-2 rounded-2xl bg-white/15 p-3 text-sm";
  if (live.isHost)
    return live.guests
      .filter(({ status }) => status === "REQUESTED")
      .map((guest) => (
        <div key={guest.id} role="status" className={box}>
          <span className="min-w-0 flex-1 basis-40 break-words">
            {t.live.wants(guest.username)}
          </span>
          <Button
            pending={action.isPending}
            onClick={() => set(guest.id, "JOINED")}
          >
            {t.live.accept}
          </Button>
          <Button
            variant="secondary"
            pending={action.isPending}
            onClick={() => set(guest.id, "DECLINED")}
          >
            {t.live.decline}
          </Button>
        </div>
      ));
  if (live.myGuest === "INVITED")
    return (
      <div role="status" className={box}>
        <span className="basis-full">
          <span className="block font-semibold">
            {t.live.invitedYou(live.host.username)}
          </span>
          {t.live.invitedHint}
        </span>
        <Button pending={action.isPending} onClick={() => set(me.id, "JOINED")}>
          {t.live.accept}
        </Button>
        <Button
          variant="secondary"
          pending={action.isPending}
          onClick={() => set(me.id, "DECLINED")}
        >
          {t.live.decline}
        </Button>
      </div>
    );
  if (live.myGuest === "JOINED") return null;
  const asked = live.myGuest === "REQUESTED";
  return (
    <button
      type="button"
      disabled={action.isPending}
      className="flex h-11 items-center justify-center gap-2 self-start rounded-full bg-white/15 px-4 text-sm font-semibold hover:bg-white/25 disabled:opacity-50"
      onClick={() =>
        asked
          ? set(me.id, "LEFT")
          : action.mutate({ path: "/guests", method: "POST" })
      }
    >
      <UserPlus className="size-4" aria-hidden="true" />
      {asked ? t.live.requested : t.live.request}
    </button>
  );
}
