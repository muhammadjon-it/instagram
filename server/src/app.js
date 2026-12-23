import { AppError, errorBody } from './http/errors.js';
import { createAccountService } from './services/account.js';
import { createFollowService } from './services/follow.js';
import { createMessageService } from './services/message.js';
import { createPostService } from './services/post.js';
import { validateMedia } from './media/validate.js';
import { createProfileService } from './services/profile.js';
import { createLikeService } from './services/like.js';
import { matchRoute } from './http/router.js';
import { moduleRoutes } from './modules/index.js';

export function createApp({ db, routes = moduleRoutes } = {}) {
  const services = db ? {
    accounts: createAccountService(db),
    follows: createFollowService(db),
    messages: createMessageService(db),
    posts: createPostService(db),
    profiles: createProfileService(db),
    likes: createLikeService(db),
  } : null;
  return {
    async inject({ method, path, query = {}, body = {}, headers = {} }) {
      if (method === 'GET' && path === '/health') return { statusCode: 200, body: { ok: true } };
      if (!services) return fail(new AppError(503, 'DB_UNAVAILABLE', 'errors.databaseUnavailable'));
      const match = matchRoute(routes, method, path);
      if (match) {
        try {
          return await match.route.handler({ db, params: match.params, query, body, headers });
        } catch (error) {
          return fail(error instanceof AppError ? error : new AppError(500, 'INTERNAL_ERROR', 'errors.internal'));
        }
      }
      try {
        if (method === 'POST' && path === '/api/accounts') return ok(await services.accounts.create(body), 201);
        if (method === 'PATCH' && path.startsWith('/api/accounts/') && path.endsWith('/visibility')) {
          if (!['PUBLIC', 'PRIVATE'].includes(body.visibility)) throw new Error('INVALID_VISIBILITY');
          const id = path.split('/')[3];
          return ok(await db.account.update({ where: { id }, data: { visibility: body.visibility } }));
        }
        if (method === 'PATCH' && path.startsWith('/api/profiles/')) return ok(await services.profiles.update(path.split('/')[3], body));
        if (method === 'GET' && path.startsWith('/api/profiles/')) return ok(await services.profiles.get(path.split('/')[3]));
        if (method === 'POST' && path === '/api/follows') return ok(await services.follows.request(body.followerId, body.followingId, body.privateTarget));
        if (method === 'PATCH' && path === '/api/follows/decision') return ok(await services.follows.decide(body.followerId, body.followingId, body.accepted === true));
        if (method === 'POST' && path === '/api/messages') return ok(await services.messages.send(body.conversationId, body.senderId, headers['idempotency-key'] || body.clientMessageId, body.body), 201);
        if (method === 'POST' && path === '/api/media') {
          const media = validateMedia(body.media);
          if (!media.ok) throw new Error(media.code);
          return ok(await db.media.create({ data: { ownerId: body.ownerId, objectKey: body.objectKey, mimeType: body.media.mimeType, byteSize: body.media.byteSize, durationMs: body.media.durationMs, state: 'PROCESSING' } }), 201);
        }
        if (method === 'POST' && path === '/api/posts') return ok(await services.posts.create(body.authorId, body.caption, body.mediaIds), 201);
        if (method === 'POST' && path === '/api/likes') return ok(await services.likes.like(body.postId, body.accountId), 201);
        if (method === 'DELETE' && path === '/api/likes') return ok(await services.likes.unlike(body.postId, body.accountId));
        if (method === 'POST' && path.startsWith('/api/posts/') && path.endsWith('/publish')) return ok(await services.posts.publish(path.split('/')[3]));
        if (method === 'POST' && (path === '/api/stories' || path === '/api/reels')) {
          const model = path === '/api/stories' ? 'story' : 'reel';
          const media = validateMedia(body.media);
          if (!media.ok) throw new Error(media.code);
          return ok(await db[model].create({ data: { authorId: body.authorId, mediaId: body.mediaId, ...(model === 'story' ? { expiresAt: new Date(Date.now() + 86_400_000) } : {}), state: 'PROCESSING' } }), 201);
        }
      } catch (error) {
        return fail(new AppError(400, error.message || 'BAD_REQUEST', `errors.${error.message || 'badRequest'}`));
      }
      const error = new AppError(404, 'NOT_FOUND', 'errors.notFound');
      return fail(error);
    },
  };
}

function ok(body, statusCode = 200) { return { statusCode, body }; }
function fail(error) { return { statusCode: error.statusCode, body: errorBody(error) }; }
