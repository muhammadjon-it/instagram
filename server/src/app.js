import { AppError, errorBody } from './http/errors.js';

export function createApp() {
  return {
    async inject({ method, path }) {
      if (method === 'GET' && path === '/health') return { statusCode: 200, body: { ok: true } };
      const error = new AppError(404, 'NOT_FOUND', 'errors.notFound');
      return { statusCode: error.statusCode, body: errorBody(error) };
    },
  };
}
