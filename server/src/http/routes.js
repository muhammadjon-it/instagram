import { createAccountService } from '../services/account.js';
import { createConversationService } from '../services/conversation.js';
import { createFollowService } from '../services/follow.js';
import { createLikeService } from '../services/like.js';
import { readableMedia } from '../services/media.js';
import { createMessageService } from '../services/message.js';
import { createProfileService } from '../services/profile.js';
import { createPublication, readPublication } from '../services/publication.js';

const ok = (body, statusCode = 200) => ({ statusCode, body });

// actorId ҳамеша аз сессия меояд. ID-и иҷрокунанда аз body ҳеҷ гоҳ гирифта намешавад.
const publication = (model, base) => [
  { method: 'POST', path: base, requireKey: true, handler: async ({ db, actorId, body }) => ok(await createPublication(db, model, actorId, { mediaIds: model === 'post' ? body.mediaIds : [body.mediaId], caption: body.caption }), 201) },
  { method: 'GET', path: `${base}/:id`, handler: async ({ db, actorId, params }) => ok(await readPublication(db, model, params.id, actorId)) },
];

const queue = ({ upload, queued }, { pipeline, afterCommit }) => {
  if (queued) afterCommit(() => pipeline.enqueue(upload.id));
  return ok(upload, 202);
};

export const coreRoutes = [
  { method: 'GET', path: '/api/accounts/:id', handler: async ({ db, actorId, params }) => ok(await createAccountService(db).read(params.id, actorId)) },
  { method: 'PATCH', path: '/api/accounts/:id/visibility', handler: async ({ db, actorId, params, body }) => ok(await createAccountService(db).setVisibility(params.id, actorId, body.visibility)) },
  { method: 'GET', path: '/api/profiles/:id', handler: async ({ db, actorId, params }) => ok(await createProfileService(db).get(params.id, actorId)) },
  { method: 'PATCH', path: '/api/profiles/:id', handler: async ({ db, actorId, params, body }) => ok(await createProfileService(db).update(params.id, actorId, body)) },

  { method: 'POST', path: '/api/follows', handler: async ({ db, actorId, body }) => ok(await createFollowService(db).request(actorId, body.followingId)) },
  { method: 'DELETE', path: '/api/follows/:id', handler: async ({ db, actorId, params }) => ok(await createFollowService(db).remove(actorId, params.id)) },
  { method: 'PATCH', path: '/api/follows/decision', handler: async ({ db, actorId, body }) => ok(await createFollowService(db).decide(body.followerId, actorId, body.accepted)) },

  ...publication('post', '/api/posts'),
  ...publication('story', '/api/stories'),
  ...publication('reel', '/api/reels'),
  { method: 'POST', path: '/api/likes', handler: async ({ db, actorId, body }) => ok(await createLikeService(db).like(String(body.postId), actorId)) },
  { method: 'DELETE', path: '/api/likes', handler: async ({ db, actorId, body }) => ok(await createLikeService(db).unlike(String(body.postId), actorId)) },

  { method: 'POST', path: '/api/uploads/init', requireKey: true, handler: async ({ db, uploads, actorId, body }) => ok(await uploads.init(db, actorId, body), 201) },
  { method: 'PUT', path: '/api/uploads/:id/content', rawBody: true, handler: async ({ uploads, actorId, params, stream }) => ok(await uploads.receive(actorId, params.id, stream)) },
  { method: 'GET', path: '/api/uploads/:id', handler: async ({ db, uploads, actorId, params }) => ok(await uploads.status(db, actorId, params.id)) },
  { method: 'POST', path: '/api/uploads/:id/complete', handler: async (ctx) => queue(await ctx.uploads.complete(ctx.db, ctx.actorId, ctx.params.id), ctx) },
  { method: 'POST', path: '/api/uploads/:id/retry', handler: async (ctx) => queue(await ctx.uploads.retry(ctx.db, ctx.actorId, ctx.params.id), ctx) },
  { method: 'GET', path: '/api/media/:id', handler: async ({ db, storage, actorId, params }) => {
    const { objectKey, mimeType } = await readableMedia(db, params.id, actorId);
    const { stream, size } = await storage.read(objectKey);
    return { statusCode: 200, stream, headers: { 'content-type': mimeType, 'content-length': size, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } };
  } },

  { method: 'GET', path: '/api/conversations/:id', handler: async ({ db, actorId, params }) => ok(await createConversationService(db).read(params.id, actorId)) },
  // Калиди такрори паём clientMessageId аст, на Idempotency-Key.
  { method: 'POST', path: '/api/messages', idempotent: false, handler: async ({ db, hub, actorId, body, headers }) => {
    const sent = await createMessageService(db).send({ conversationId: body.conversationId, body: body.body, mediaId: body.mediaId, senderId: actorId, clientMessageId: body.clientMessageId ?? headers['idempotency-key'] });
    hub?.deliver(sent);
    return ok(sent.message, sent.duplicate ? 200 : 201);
  } },
];
