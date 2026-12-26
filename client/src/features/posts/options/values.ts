export type Audience = "EVERYONE" | "FOLLOWERS" | "FOLLOWING";
export type AudienceChoice = Audience | "NOBODY";
export type Collaborator = {
  id: string;
  username: string;
  displayName: string | null;
  avatarMediaId: string | null;
  status: "PENDING" | "ACCEPTED";
};
// Он чи пост ва Reel ҳангоми сохтан якхела доранд (018).
export type PostOptions = {
  aiLabel: boolean;
  audience: AudienceChoice;
  publishAt: string | null; // UTC. "": вақт пурра нест
  collaborators: Collaborator[];
};
export const NO_OPTIONS: PostOptions = {
  aiLabel: false,
  audience: "EVERYONE",
  publishAt: null,
  collaborators: [],
};
export const MINUTE = 60_000;
const DAYS = 30 * 24 * 60 * MINUTE;

// Вақт аз 1 дақиқа то 30 рӯз. Сервер ҳамин қоидаро аз нав месанҷад.
export function timeProblem(publishAt: string | null) {
  if (publishAt === null) return null;
  const delay = Date.parse(publishAt) - Date.now();
  if (Number.isNaN(delay)) return "badTime";
  if (delay < MINUTE) return "tooSoon";
  return delay > DAYS ? "tooLate" : null;
}

export const optionsBody = ({
  aiLabel,
  audience,
  publishAt,
  collaborators,
}: PostOptions) => ({
  aiLabel,
  commentAudience: audience,
  publishAt,
  collaborators: collaborators.map((one) => one.id),
});
