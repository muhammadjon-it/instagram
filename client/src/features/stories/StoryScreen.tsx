"use client";

import { useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import {
  Ellipsis,
  Eye,
  Heart,
  Pause,
  Play,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { useMe } from "@/features/auth/session";
import { SharePanel } from "@/features/direct/SharePanel";
import { StoryReply } from "@/features/direct/StoryReply";
import { useFail } from "@/features/interactions/api";
import { useCopyLink } from "@/features/interactions/copyLink";
import { flip } from "@/features/interactions/switches";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { MessagesIcon } from "@/features/shell/NavIcons";
import { api, type ApiError } from "@/shared/api/client";
import { formatAgo, formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@/shared/ui/action-menu";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import {
  useDeleteHighlight,
  useDeleteStory,
  useStoryLabel,
  type Story,
  type StoryElement,
} from "./api";
import { openStoryEdit } from "./composerStore";
import { Strokes } from "./Drawing";
import { AddToHighlight, EditHighlight } from "./HighlightDialog";
import { audioTitle } from "@/features/reels/audioTitle";
import { ElementView } from "./ElementView";
import { StoryMusic } from "./StoryMusic";
import { Insights } from "./Insights";
import {
  ElementArea,
  placeOf,
  PostCardInStory,
  StoryFrame,
} from "./StoryFrame";
import { Gone, Loading, Middle } from "./StoryViewer";
import { closeViewer, setMuted, useViewer } from "./viewerStore";

const SHOWN = 5000; // акс ва корти пост (008-AC24)
const HOLD = 250;
const control = "text-white hover:bg-white/15 [&_svg]:drop-shadow";
type Panel =
  | "insights"
  | "delete"
  | "highlight"
  | "edit-highlight"
  | "delete-highlight"
  | "share";

type Props = {
  story: Story;
  index: number;
  count: number;
  title?: string; // номи Highlight
  next?: Story;
  highlightId?: string; // танҳо барои соҳиби он
  pressed: number;
  onChange: (story: Story) => void;
  onStep: (step: number) => void;
  onClose: () => void;
};

export function StoryScreen(props: Props) {
  const { story, index, count, title, next, highlightId, pressed } = props;
  const { onChange, onStep, onClose } = props;
  const t = useT();
  const me = useMe();
  const client = useQueryClient();
  const { locale } = useLocale();
  const fail = useFail();
  const link = useCopyLink(`/stories/${story.author.username}/${story.id}`);
  const remove = useDeleteStory();
  const label = useStoryLabel();
  const removeHighlight = useDeleteHighlight();
  const { author, media, active } = story;
  const isOwn = author.id === me.id;
  const isVideo = media?.mimeType.startsWith("video/") ?? false;

  const [ready, setReady] = useState(story.kind === "POST" && !story.post);
  const [state, setState] = useState<"ok" | "failed" | "gone">("ok");
  const [attempt, setAttempt] = useState(0);
  const [panel, setPanel] = useState<Panel | null>(null);
  // Ҳар сабаби таваққуф алоҳида: бастани меню Pause-и дастиро намебардорад (008-AC26).
  const [reasons, setReasons] = useState<Record<string, boolean>>({});
  const pause = useCallback(
    (reason: string, on: boolean) =>
      setReasons((old) =>
        old[reason] === on ? old : { ...old, [reason]: on },
      ),
    [],
  );
  const running =
    ready &&
    state === "ok" &&
    !panel &&
    !link.dialog &&
    !Object.values(reasons).some(Boolean);
  const manual = Boolean(reasons.manual);

  const firstPress = useRef(pressed);
  useEffect(() => {
    if (firstPress.current === pressed) return;
    firstPress.current = pressed;
    setReasons((old) => ({ ...old, manual: !old.manual }));
  }, [pressed]);
  useEffect(() => {
    const change = () => pause("hidden", document.hidden);
    const release = () => pause("touch", false);
    change();
    document.addEventListener("visibilitychange", change);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      document.removeEventListener("visibilitychange", change);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, [pause]);

  const bar = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const passed = useRef(0);
  // Чанд фоиз дида шуд: ҳангоми гузаштан ба сервер меравад (R-164).
  const reached = useRef(0);
  const report = isOwn || !active ? null : story.id;
  useEffect(
    () => () => {
      const percent = Math.round(reached.current * 100);
      if (report && percent)
        api(`/stories/${report}/watch`, {
          method: "POST",
          body: { percent },
        }).catch(() => {});
    },
    [report],
  );
  const end = useEffectEvent(() => onStep(1));
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let before = performance.now();
    const tick = (now: number) => {
      const element = video.current;
      let share: number;
      if (isVideo)
        share = element?.duration ? element.currentTime / element.duration : 0;
      else {
        passed.current += now - before;
        before = now;
        share = passed.current / SHOWN;
      }
      reached.current = Math.max(reached.current, Math.min(1, share));
      if (bar.current)
        bar.current.style.transform = `scaleX(${Math.min(1, share)})`;
      if (!isVideo && share >= 1) return end();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, isVideo]);

  const muted = useViewer((view) => view.muted);
  useEffect(() => {
    if (video.current) video.current.muted = muted;
  }, [muted, attempt]);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (!running) return element.pause();
    element.play().catch((error: DOMException) => {
      // Браузер садоро иҷозат надод: бе садо сар мешавад (008-AC27).
      if (error.name !== "NotAllowedError" || element.muted) return;
      element.muted = true;
      setMuted(true);
      element.play().catch(() => {});
    });
  }, [running, attempt]);

  // Ҳуқуқ дар ин вақт гум шуд: паём ва имкони гузаштан (008-AC35).
  const onError = useCallback(
    (error: ApiError) => {
      if (error.status === 403 || error.status === 404) setState("gone");
      else fail(error);
    },
    [fail],
  );
  const latest = useRef(story);
  useEffect(() => {
    latest.current = story;
  });
  const see = useEffectEvent(() => {
    if (isOwn || !active) return;
    // Кушодани такрорӣ низ як Views аст (011-AC12).
    api(`/stories/${story.id}/view`, { method: "PUT" }).then(
      () =>
        latest.current.viewer.seen ||
        onChange({
          ...latest.current,
          viewer: { ...latest.current.viewer, seen: true },
        }),
      (error: ApiError) => {
        if (error.status === 403 || error.status === 404) setState("gone");
      },
    );
  });
  useEffect(() => {
    if (ready) see();
  }, [ready]);
  // Файл кушода нашуд: ё Story дигар дастрас нест, ё алоқа.
  const fileFailed = () => {
    if (!active) return setState("failed");
    api(`/stories/${story.id}`).then(
      () => setState("failed"),
      (error: ApiError) =>
        setState(
          error.status === 403 || error.status === 404 ? "gone" : "failed",
        ),
    );
  };
  // Акси навбатӣ пешакӣ гирифта мешавад.
  const nextImage =
    next?.media && !next.media.mimeType.startsWith("video/")
      ? next.media.url
      : undefined;
  useEffect(() => {
    if (ready && nextImage) new Image().src = nextImage;
  }, [ready, nextImage]);

  const like = () =>
    flip(`story:${story.id}`, story.viewer.liked, {
      send: (on) =>
        api(`/stories/${story.id}/like`, { method: on ? "PUT" : "DELETE" }),
      show: (on) =>
        onChange({
          ...latest.current,
          viewer: { ...latest.current.viewer, liked: on },
        }),
      onError,
    });
  const answered = (element: StoryElement) => {
    pause("focus", false);
    onChange({
      ...latest.current,
      elements: latest.current.elements.map((old) =>
        old.id === element.id ? element : old,
      ),
    });
  };

  const down = useRef(0);
  const zone = (step: number) => ({
    onPointerDown: () => {
      down.current = performance.now();
      pause("touch", true);
    },
    onClick: () => {
      if (performance.now() - down.current < HOLD) onStep(step);
    },
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
  });
  const date = new Date(story.createdAt);
  const close = () => setPanel(null);
  return (
    <StoryFrame className="md:rounded-xl">
      {media &&
        (isVideo ? (
          <video
            key={attempt}
            ref={video}
            src={media.url}
            playsInline
            preload="auto"
            aria-label={t.stories.viewer.image(author.username)}
            className="absolute inset-0 size-full object-contain"
            onLoadedData={() => setReady(true)}
            onEnded={() => {
              reached.current = 1;
              onStep(1);
            }}
            onError={fileFailed}
          />
        ) : (
          <img
            key={attempt}
            src={media.url}
            alt={t.stories.viewer.image(author.username)}
            draggable={false}
            className="absolute inset-0 size-full object-contain"
            onLoad={() => setReady(true)}
            onError={fileFailed}
          />
        ))}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 flex touch-manipulation select-none [-webkit-touch-callout:none]"
      >
        <div data-zone="previous" className="w-1/3" {...zone(-1)} />
        <div data-zone="next" className="flex-1" {...zone(1)} />
      </div>
      {story.kind === "POST" && state === "ok" && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          {story.post ? (
            <SafeLink
              href={`/p/${story.post.id}`}
              aria-label={t.stories.viewer.openPost(story.post.author.username)}
              className="pointer-events-auto"
              onNavigate={closeViewer}
            >
              <PostCardInStory
                key={attempt}
                post={story.post}
                onReady={() => setReady(true)}
                onFail={fileFailed}
              />
            </SafeLink>
          ) : (
            <PostCardInStory post={null} />
          )}
        </div>
      )}
      {state === "ok" && (
        <div
          onPointerDown={() => pause("touch", true)}
          onFocus={(event) =>
            pause("focus", event.target.matches(":focus-visible"))
          }
          onBlur={() => pause("focus", false)}
        >
          {story.audio && (
            <StoryMusic
              audio={story.audio}
              title={audioTitle(t, story.audio)}
              running={running}
              muted={muted}
            />
          )}
          {story.elements.map(
            (element) =>
              element.kind === "DRAW" && (
                <Strokes key={element.id} strokes={element.strokes} />
              ),
          )}
          <ElementArea>
            {story.elements
              .filter(({ kind }) => kind !== "DRAW")
              .map((element) => (
                <div
                  key={element.id}
                  data-element={element.kind}
                  className={cn(
                    "absolute",
                    // Матн пахши чап ва ростро намебандад.
                    element.kind === "TEXT" && "pointer-events-none!",
                  )}
                  style={placeOf(element)}
                >
                  <ElementView
                    storyId={story.id}
                    element={element}
                    canAnswer={!isOwn && active}
                    onAnswer={answered}
                    onError={onError}
                    onTyping={(typing) => pause("typing", typing)}
                    onLeave={closeViewer}
                  />
                </div>
              ))}
          </ElementArea>
        </div>
      )}
      {!ready && state === "ok" && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <Loading />
        </div>
      )}
      {state === "gone" && (
        <Middle>
          <Gone onNext={() => onStep(1)} />
        </Middle>
      )}
      {state === "failed" && (
        <Middle>
          <p role="alert">{t.stories.viewer.fileError}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              onClick={() => {
                setReady(false);
                setState("ok");
                setAttempt(attempt + 1);
              }}
            >
              {t.common.retry}
            </Button>
            <Button variant="secondary" onClick={() => onStep(1)}>
              {t.stories.viewer.next}
            </Button>
          </div>
        </Middle>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 bg-linear-to-b from-black/60 to-transparent px-2 pt-2 pb-4 *:pointer-events-auto">
        <div
          role="img"
          aria-label={t.stories.viewer.progress(index + 1, count)}
          className="flex gap-0.5"
        >
          {Array.from({ length: count }, (_, i) => (
            <div
              key={i}
              data-bar={i === index ? "now" : undefined}
              className="h-0.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/35"
            >
              <div
                ref={i === index ? bar : undefined}
                className="h-full origin-left bg-white"
                style={{ transform: `scaleX(${i < index ? 1 : 0})` }}
              />
            </div>
          ))}
        </div>
        <div className="flex items-center">
          <SafeLink
            href={`/${author.username}`}
            onNavigate={closeViewer}
            className="flex min-h-11 min-w-0 items-center gap-2 text-sm font-semibold"
          >
            <Avatar
              name={author.username}
              mediaId={author.avatarMediaId}
              className="size-8 text-sm text-ink"
            />
            <span className="min-w-0">
              <span className="block truncate">{author.username}</span>
              {title && (
                <span className="block truncate text-xs font-normal">
                  {title}
                </span>
              )}
            </span>
          </SafeLink>
          <time
            dateTime={date.toISOString()}
            title={formatDateTime(date, locale, me.timeZone)}
            className="ml-2 shrink-0 text-xs whitespace-nowrap text-white/85"
          >
            {formatAgo(date, locale, undefined, me.timeZone)}
          </time>
          {story.aiLabel && (
            <span
              role="img"
              aria-label={t.options.ai}
              title={t.options.ai}
              className="ml-2 flex size-5 shrink-0 items-center justify-center"
            >
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
          )}
          {story.audience === "CLOSE_FRIENDS" && (
            <span
              role="img"
              aria-label={t.stories.closeFriends}
              title={t.stories.closeFriends}
              className="ml-2 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#1cd14f] text-white"
            >
              <Star className="size-3 fill-current" aria-hidden="true" />
            </span>
          )}
          <div className="ml-auto flex shrink-0 max-md:-mr-1.5 max-md:*:w-9.5">
            <Button
              variant="ghost"
              size="icon"
              className={control}
              aria-label={
                manual ? t.stories.viewer.play : t.stories.viewer.pause
              }
              onClick={() => pause("manual", !manual)}
            >
              {manual ? <Play aria-hidden /> : <Pause aria-hidden />}
            </Button>
            {(isVideo || story.audio) && (
              <Button
                variant="ghost"
                size="icon"
                className={control}
                aria-label={
                  muted ? t.stories.viewer.unmute : t.stories.viewer.mute
                }
                onClick={() => setMuted(!muted)}
              >
                {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
              </Button>
            )}
            {(isOwn || active) && (
              <Menu onOpenChange={(open) => pause("menu", open)}>
                <MenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={control}
                    aria-label={t.stories.viewer.options}
                  >
                    <Ellipsis aria-hidden />
                  </Button>
                </MenuTrigger>
                <MenuContent label={t.stories.viewer.options}>
                  {isOwn && (
                    <MenuItem
                      className="font-bold text-danger-ink"
                      onSelect={() => setPanel("delete")}
                    >
                      {t.stories.viewer.remove}
                    </MenuItem>
                  )}
                  {highlightId && (
                    <>
                      <MenuItem
                        className="text-danger-ink"
                        onSelect={() => setPanel("delete-highlight")}
                      >
                        {t.stories.highlight.remove}
                      </MenuItem>
                      <MenuItem onSelect={() => setPanel("edit-highlight")}>
                        {t.stories.highlight.edit}
                      </MenuItem>
                    </>
                  )}
                  {story.editableUntil &&
                    new Date(story.editableUntil) > new Date() && (
                      <MenuItem
                        onSelect={() => {
                          onClose();
                          openStoryEdit(story);
                        }}
                      >
                        {t.storyExtras.edit}
                      </MenuItem>
                    )}
                  {isOwn && (
                    <MenuItem
                      onSelect={() =>
                        label.mutate({ id: story.id, aiLabel: !story.aiLabel })
                      }
                    >
                      {story.aiLabel ? t.options.removeAi : t.options.addAi}
                    </MenuItem>
                  )}
                  {isOwn && (
                    <MenuItem onSelect={() => setPanel("highlight")}>
                      {t.stories.highlight.add}
                    </MenuItem>
                  )}
                  {!isOwn &&
                    story.elements.some(
                      (one) =>
                        one.kind === "MENTION" && one.account.id === me.id,
                    ) && (
                      <MenuItem
                        onSelect={() =>
                          api<Story>(`/stories/${story.id}/mentions/me`, {
                            method: "DELETE",
                          }).then(onChange, onError)
                        }
                      >
                        {t.profileExtras.untag}
                      </MenuItem>
                    )}
                  {active && (
                    <MenuItem onSelect={link.copy}>
                      {t.stories.viewer.copyLink}
                    </MenuItem>
                  )}
                  <MenuItem>{t.stories.viewer.cancel}</MenuItem>
                </MenuContent>
              </Menu>
            )}
            <Button
              variant="ghost"
              size="icon"
              className={control}
              aria-label={t.common.close}
              onClick={onClose}
            >
              <X aria-hidden />
            </Button>
          </div>
        </div>
      </div>

      {state === "ok" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-between bg-linear-to-t from-black/60 to-transparent px-2 pt-4 pb-2 *:pointer-events-auto">
          {isOwn ? (
            <Button
              variant="ghost"
              size="profile"
              className={control}
              aria-label={t.stories.insights.open(story.viewerCount ?? 0)}
              onClick={() => setPanel("insights")}
            >
              <Eye className="size-5" aria-hidden="true" />
              {story.viewerCount ?? 0}
            </Button>
          ) : (
            active && (
              <StoryReply
                storyId={story.id}
                username={author.username}
                onTyping={(typing) => pause("reply", typing)}
                onError={onError}
              />
            )
          )}
          {active && (
            <div className="ml-auto flex shrink-0 [&_svg]:size-6">
              {!isOwn && (
                <Button
                  variant="ghost"
                  size="icon"
                  className={control}
                  aria-label={t.stories.viewer.like}
                  aria-pressed={story.viewer.liked}
                  onClick={like}
                >
                  <Heart
                    className={cn(
                      "size-7",
                      story.viewer.liked && "fill-[#ff3040] text-[#ff3040]",
                    )}
                    aria-hidden="true"
                  />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className={cn(control, "[&_svg]:stroke-white")}
                aria-label={t.direct.story.share}
                onClick={() => setPanel("share")}
              >
                <MessagesIcon />
              </Button>
            </div>
          )}
        </div>
      )}

      {link.dialog}
      {panel === "share" && (
        <SharePanel
          card={{ kind: "STORY", id: story.id }}
          path={`/stories/${author.username}/${story.id}`}
          onClose={close}
        />
      )}
      {panel === "insights" && <Insights story={story} onClose={close} />}
      {panel === "highlight" && (
        <AddToHighlight story={story} onClose={close} />
      )}
      {panel === "edit-highlight" && highlightId && (
        <EditHighlight id={highlightId} onClose={close} onSaved={onClose} />
      )}
      {panel === "delete" && (
        <ConfirmDialog
          title={t.stories.viewer.removeTitle}
          text={t.stories.viewer.removeHint}
          action={t.stories.viewer.remove}
          danger
          pending={remove.isPending}
          onClose={close}
          onConfirm={() =>
            remove.mutate(story.id, {
              onSuccess: () => {
                showToast(t.stories.viewer.removed);
                onClose();
              },
              onError: fail,
            })
          }
        />
      )}
      {panel === "delete-highlight" && highlightId && (
        <ConfirmDialog
          title={t.stories.highlight.removeTitle}
          text={t.stories.highlight.removeHint}
          action={t.stories.highlight.remove}
          danger
          pending={removeHighlight.isPending}
          onClose={close}
          onConfirm={() =>
            removeHighlight.mutate(highlightId, {
              onSuccess: () => {
                showToast(t.stories.highlight.removed);
                client.removeQueries({ queryKey: ["story-set"] });
                onClose();
              },
              onError: fail,
            })
          }
        />
      )}
    </StoryFrame>
  );
}
