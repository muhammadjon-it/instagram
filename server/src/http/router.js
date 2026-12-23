// Route: { method, path: '/api/profiles/:id', handler({ db, params, query, body, headers }) => ({ statusCode, body }) }
// Агар ду route мувофиқ оянд, аввалинаш кор мекунад: '/x/me'-ро пеш аз '/x/:id' нависед.
export function matchRoute(routes, method, path) {
  const parts = path.split('/');
  for (const route of routes) {
    if (route.method !== method) continue;
    const pattern = route.path.split('/');
    if (pattern.length !== parts.length) continue;
    const params = {};
    const matched = pattern.every((segment, i) => {
      if (!segment.startsWith(':')) return segment === parts[i];
      if (!parts[i]) return false;
      try { params[segment.slice(1)] = decodeURIComponent(parts[i]); } catch { return false; }
      return true;
    });
    if (matched) return { route, params };
  }
  return null;
}
