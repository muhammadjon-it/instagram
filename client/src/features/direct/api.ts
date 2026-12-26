import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { SESSION_KEY, type Session } from "@/features/auth/session";
import { useFail } from "@/features/interactions/api";
import type { Media } from "@/features/posts/api";
import { api } from "@/shared/api/client";

export type Person =
  | {
      id: string;
      username: string;
      displayName: string | null;
      avatarMediaId: string | null;
      deleted: false;
    }
  | { id: string; deleted: true };
export type Presence = { online: boolean; lastActiveAt: string | null } | null;
export type Content =
  "TEXT" | "IMAGE" | "VIDEO" | "VOICE" | "POST" | "STORY" | "PROFILE";
export type Chat = {
  id: string;
  folder: "CHATS" | "REQUESTS" | "HIDDEN";
  pending: boolean; // дархости ҳанӯз қабулнашуда
  restricted: boolean;
  blocked: boolean;
  canSend: boolean;
  canVoice: boolean;
  other: Person;
  unread: number;
  otherSeenSeq: number;
  otherDeliveredSeq: number;
  presence: Presence;
  lastMessage: {
    id: string;
    seq: number;
    senderId: string;
    content: Content;
    body: string | null;
    createdAt: string;
  } | null;
};
type Author = {
  id: string;
  username: string;
  displayName: string | null;
  avatarMediaId: string | null;
};
export type Card =
  | { kind: "POST" | "REEL" | "STORY" | "PROFILE"; available: false }
  | {
      kind: "POST" | "REEL";
      available: true;
      id: string;
      author: Author;
      caption: string | null;
      media: Media | null;
      mediaCount: number;
    }
  | {
      kind: "STORY";
      available: true;
      id: string;
      author: Author;
      media: Media | null;
    }
  | ({ kind: "PROFILE"; available: true; posts: Media[] } & Author);
export type Reply =
  | { available: false }
  | {
      available: true;
      id: string;
      seq: number;
      senderId: string;
      content: Content;
      body: string | null;
      media: Media | null;
    };
type Base = {
  id: string;
  conversationId: string;
  seq: number;
  version: number;
  senderId: string;
  clientMessageId: string;
  createdAt: string;
};
export type Message = Base & {
  unsent: false;
  sender: Person;
  content: Content;
  body: string | null;
  media: Media | null;
  card: Card | null;
  replyTo: Reply | null;
  reactions: { accountId: string; emoji: string }[];
  editedAt: string | null;
};
export type AnyMessage = Message | (Base & { unsent: true });

type ListPage = {
  conversations: Chat[];
  requestCount: number;
  hiddenCount: number;
  nextCursor: string | null;
};
type MessagesPage = { messages: AnyMessage[]; nextCursor: string | null };
// synced: то ин version ҳама тағйиротро сервер додааст. Ҳодисаи зинда онро пеш намебарад,
// пас чизе, ки ҳангоми қатъи шабака гум шуд, баъди пайваст меояд (009-AC13).
export type ChatData = {
  chat: Chat;
  messages: Message[];
  nextCursor: string | null;
  synced: number;
};

// hidden: дархостҳо бо калимаи Hidden Words (R-127)
const FOLDERS = ["chats", "requests", "hidden"] as const;
export type Folder = (typeof FOLDERS)[number];
export const FOLDER_PATHS: Record<Chat["folder"], string> = {
  CHATS: "/direct",
  REQUESTS: "/direct/requests",
  HIDDEN: "/direct/requests/hidden",
};
const LIST = ["direct"];
export const chatKey = (id: string) => ["direct-chat", id];

const lastVersion = (messages: AnyMessage[]) =>
  Math.max(0, ...messages.map((message) => message.version));

// Паёми нав ба ҷояш меравад, тағйирёфта иваз ва бозпасгирифта нест мешавад.
export function merge(old: Message[], changes: AnyMessage[]) {
  const rows = new Map(old.map((message) => [message.id, message]));
  for (const message of changes) {
    if (message.unsent) rows.delete(message.id);
    else if ((rows.get(message.id)?.version ?? 0) <= message.version)
      rows.set(message.id, message);
  }
  const gone = new Set(changes.filter((m) => m.unsent).map((m) => m.id));
  return [...rows.values()]
    .map((message) =>
      message.replyTo?.available && gone.has(message.replyTo.id)
        ? { ...message, replyTo: { available: false as const } }
        : message,
    )
    .sort((a, b) => a.seq - b.seq);
}

export const useChats = (folder: Folder) =>
  useInfiniteQuery({
    queryKey: [...LIST, folder],
    queryFn: ({ pageParam }) =>
      api<ListPage>(
        `/conversations?folder=${folder}${pageParam ? `&cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
  });

export const refreshChats = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: LIST });

// Мазмуни чат баъди баромадан дар хотира намемонад: ҳуқуқи кортҳо метавонад иваз шавад (009-AC26).
export const useChat = (id: string) =>
  useQuery({
    queryKey: chatKey(id),
    async queryFn(): Promise<ChatData> {
      const { messages, nextCursor, ...chat } = await api<Chat & MessagesPage>(
        `/conversations/${id}`,
      );
      return {
        chat,
        messages: merge([], messages),
        nextCursor,
        synced: lastVersion(messages),
      };
    },
    staleTime: Infinity,
    gcTime: 0,
  });

export const patchChat = (
  client: QueryClient,
  id: string,
  change: (data: ChatData) => ChatData,
) => client.setQueryData<ChatData>(chatKey(id), (data) => data && change(data));

// Сатри чат дар ҳамаи рӯйхатҳо аз рӯйи ҳолати нав.
export function patchList(client: QueryClient, chat: Chat) {
  for (const folder of FOLDERS)
    client.setQueryData<InfiniteData<ListPage, string | null>>(
      [...LIST, folder],
      (data) => {
        if (!data) return data;
        const pages = data.pages.map((page) => ({
          ...page,
          conversations: page.conversations.filter((row) => row.id !== chat.id),
        }));
        const { lastMessage } = chat;
        if (lastMessage && chat.folder.toLowerCase() === folder) {
          const index = pages.findIndex((page) =>
            page.conversations.some(
              (row) => row.lastMessage!.seq < lastMessage.seq,
            ),
          );
          const page = pages[index < 0 ? pages.length - 1 : index];
          // Чати кӯҳнатар аз саҳифаи охирин бо саҳифаи худаш меояд.
          if (index >= 0 || !page.nextCursor)
            page.conversations = [...page.conversations, chat].sort(
              (a, b) => b.lastMessage!.seq - a.lastMessage!.seq,
            );
        }
        return { ...data, pages };
      },
    );
}

export async function loadOlder(client: QueryClient, id: string) {
  const data = client.getQueryData<ChatData>(chatKey(id));
  if (!data?.nextCursor) return;
  const page = await api<MessagesPage>(
    `/conversations/${id}/messages?before=${data.nextCursor}`,
  );
  patchChat(client, id, (now) => ({
    ...now,
    messages: merge(now.messages, page.messages),
    nextCursor: page.nextCursor,
  }));
}
// Аз паёми дархостшуда то охир: дар рӯйхат ҷойи холӣ намемонад.
export async function loadAround(client: QueryClient, id: string, seq: number) {
  const page = await api<MessagesPage>(
    `/conversations/${id}/messages?around=${seq}`,
  );
  patchChat(client, id, (data) => ({
    ...data,
    messages: merge(data.messages, page.messages),
    nextCursor: page.nextCursor,
  }));
}
// Ҳама чизи аздастрафта баъди барқарор шудани алоқа.
export async function syncChat(client: QueryClient, id: string) {
  for (let more = true; more;) {
    const data = client.getQueryData<ChatData>(chatKey(id));
    if (!data) return;
    const result = await api<{
      conversation: Chat;
      messages: AnyMessage[];
      more: boolean;
    }>(`/conversations/${id}/changes?since=${data.synced}`);
    const oldest = data.nextCursor ? Number(data.nextCursor) : 0;
    patchChat(client, id, (now) => ({
      ...now,
      chat: result.conversation,
      // Тағйири паёми ҳанӯз борнашуда бо саҳифаи худаш меояд.
      messages: merge(
        now.messages,
        result.messages.filter((message) => message.seq >= oldest),
      ),
      synced: Math.max(now.synced, lastVersion(result.messages)),
    }));
    patchList(client, result.conversation);
    more = result.more;
  }
}

export const setUnreadChats = (client: QueryClient, messages: number) =>
  client.setQueryData<Session>(
    SESSION_KEY,
    (session) =>
      session && { ...session, unread: { ...session.unread, messages } },
  );

export async function seeChat(client: QueryClient, id: string) {
  const { unread } = await api<{ unread: number }>(
    `/conversations/${id}/seen`,
    { method: "POST" },
  );
  await client.cancelQueries({ queryKey: SESSION_KEY });
  setUnreadChats(client, unread);
  // Огоҳиномаи ин чат низ хонда шуд.
  client.invalidateQueries({ queryKey: SESSION_KEY });
  client.invalidateQueries({ queryKey: ["notifications"] });
}

export const openChat = (accountId: string) =>
  api<Chat>("/conversations", { method: "POST", body: { accountId } });

export function useAccept(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<Chat>(`/conversations/${id}/accept`, { method: "POST", body: {} }),
    onSuccess(chat) {
      patchChat(client, id, (data) => ({ ...data, chat }));
      return refreshChats(client);
    },
    onError: useFail(),
  });
}
// onDone пеш аз навсозии рӯйхат меояд: баъд чат дар экран нест ва mutate онро ҷеғ намезанад.
export function useDeleteChat(id: string, onDone: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api(`/conversations/${id}`, { method: "DELETE" }),
    onSuccess() {
      onDone();
      client.invalidateQueries({ queryKey: ["direct-search"] });
      client.invalidateQueries({ queryKey: SESSION_KEY });
      return refreshChats(client);
    },
    onError: useFail(),
  });
}

// Амали паём: ҷавоби сервер фавран ба чат меравад.
export function useMessageAction<Input>(
  run: (input: Input) => Promise<AnyMessage>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess(message) {
      patchChat(client, message.conversationId, (data) => ({
        ...data,
        messages: merge(data.messages, [message]),
      }));
      refreshChats(client);
    },
    onError: useFail(),
  });
}

export const useFiles = (id: string) =>
  useInfiniteQuery({
    queryKey: ["direct-files", id],
    queryFn: ({ pageParam }) =>
      api<{ messages: Message[]; nextCursor: string | null }>(
        `/conversations/${id}/media${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
    gcTime: 0,
  });

export type Found = {
  conversations: Chat[];
  messages: {
    id: string;
    seq: number;
    conversationId: string;
    senderId: string;
    body: string;
    createdAt: string;
    other: Person;
  }[];
};
export const useChatSearch = (q: string) =>
  useQuery({
    queryKey: ["direct-search", q],
    queryFn: () =>
      api<Found>(`/conversations/search?q=${encodeURIComponent(q)}`),
    enabled: q !== "",
    staleTime: 0,
    gcTime: 0,
  });

export type ShareCard = {
  kind: "POST" | "REEL" | "STORY" | "PROFILE";
  id: string;
};
// Аввал дӯстон. Барои «Паёми нав» ва панели Share.
export const useSharePeople = (q: string) =>
  useInfiniteQuery({
    queryKey: ["share-people", q],
    queryFn: ({ pageParam }) =>
      api<{ people: Author[]; nextCursor: string | null }>(
        `/shares/people?q=${encodeURIComponent(q)}${pageParam ? `&cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
  });
export type SharePerson = Author;
