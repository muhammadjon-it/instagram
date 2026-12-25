import { appError, forbidden, invalid } from "../utils/errors.js";
import { isVisible } from "./accountState.js";
import { createConversationService } from "./conversation.js";
import { toMedia } from "./publication.js";
import { blocksBetween } from "./restriction.js";

const KINDS = ["message-image", "message-video"];

// Барои ҳисоби ҳазфшуда ё пинҳон ба ҷойи ном аломати deleted меояд (R-125).
export const messageInclude = {
  media: true,
  sender: {
    select: {
      username: true,
      state: true,
      profile: { select: { displayName: true, avatarMediaId: true } },
    },
  },
};
const toSender = (id, sender) =>
  isVisible(sender)
    ? {
        id,
        username: sender.username,
        displayName: sender.profile?.displayName ?? null,
        avatarMediaId: sender.profile?.avatarMediaId ?? null,
        deleted: false,
      }
    : { id, deleted: true };

export const toMessage = (m) => ({
  id: m.id,
  conversationId: m.conversationId,
  senderId: m.senderId,
  sender: toSender(m.senderId, m.sender),
  clientMessageId: m.clientMessageId,
  body: m.body,
  createdAt: m.createdAt,
  media: m.media ? toMedia(m.media) : null,
});

export function createMessageService(db) {
  return {
    async send({ conversationId, senderId, clientMessageId, body, mediaId }) {
      if (typeof conversationId !== "string") throw invalid("conversationId");
      if (
        typeof clientMessageId !== "string" ||
        !clientMessageId ||
        clientMessageId.length > 200
      )
        throw invalid("clientMessageId");
      const hasText = body !== undefined && body !== null;
      const hasMedia = mediaId !== undefined && mediaId !== null;
      if (hasMedia && (typeof mediaId !== "string" || !mediaId))
        throw invalid("mediaId");
      if (
        hasText
          ? typeof body !== "string" || !body.trim() || body.length > 1000
          : !hasMedia
      )
        throw invalid("body");
      const participantIds = await createConversationService(db).requireMember(
        conversationId,
        senderId,
      );
      // Block паёми нави чати дунафараро мебандад (R-123).
      if (participantIds.length === 2) {
        const other = participantIds.find((id) => id !== senderId);
        const { state } = await db.account.findUniqueOrThrow({
          where: { id: other },
          select: { state: true },
        });
        if (!isVisible({ state })) throw forbidden();
        const block = await blocksBetween(db, senderId, other);
        if (block.byViewer || block.byOther) throw forbidden();
      }
      if (hasMedia) {
        const media = await db.media.findUnique({ where: { id: mediaId } });
        if (media?.ownerId !== senderId) throw forbidden();
        if (!KINDS.includes(media.kind)) throw invalid("mediaId", "WRONG_KIND");
        if (media.state !== "PUBLISHED") throw appError(409, "MEDIA_NOT_READY");
      }
      const { count } = await db.message.createMany({
        data: [
          {
            conversationId,
            senderId,
            clientMessageId,
            body: body ?? null,
            mediaId: mediaId ?? null,
          },
        ],
        skipDuplicates: true,
      });
      const message = await db.message.findUniqueOrThrow({
        where: {
          conversationId_senderId_clientMessageId: {
            conversationId,
            senderId,
            clientMessageId,
          },
        },
        include: messageInclude,
      });
      return {
        message: toMessage(message),
        participantIds,
        duplicate: count === 0,
      };
    },
  };
}
