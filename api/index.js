'use strict';

const { handleApi, sendError } = require('../lib/api');

function normalizeApiPath(raw) {
  if (!raw) return null;
  let value = Array.isArray(raw) ? raw.join('/') : String(raw);
  try {
    value = decodeURIComponent(value);
  } catch (_) {
    // Keep raw string if already decoded or malformed
  }
  let clean = value.split('?')[0].trim().replace(/\/+/g, '/').replace(/^\/+/, '');
  while (clean.startsWith('api/')) {
    clean = clean.slice(4);
  }
  clean = clean.replace(/\/+$/, '');
  if (!clean || clean === 'index' || clean === 'index.js' || clean === ':path*' || clean === '$1') {
    return null;
  }
  return `/api/${clean}`;
}

function resolveOriginalUrl(req) {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const url = new URL(req.url || '/', `${proto}://${host}`);

  const candidates = [];

  // 1. Query param forwarded by vercel.json rewrite
  const rawPaths = url.searchParams.getAll('__path');
  if (rawPaths.length > 0) {
    url.searchParams.delete('__path');
    candidates.push(rawPaths.join('/'));
  }

  // 2. Vercel pre-parsed req.query (in case query wasn't included in req.url)
  if (req.query && req.query.__path) {
    candidates.push(req.query.__path);
  }

  // 3. Vercel internal route matches header
  const routeMatches = req.headers['x-now-route-matches'];
  if (typeof routeMatches === 'string' && routeMatches.trim()) {
    const params = new URLSearchParams(routeMatches);
    for (const key of ['path', '1', '0', 'match']) {
      const val = params.get(key);
      if (val) candidates.push(val);
    }
  }

  // 4. Other proxy/framework original-path headers
  for (const h of [
    req.headers['x-vercel-original-path'],
    req.headers['x-invoke-path'],
    req.headers['x-matched-path'],
    req.headers['x-original-url'],
    req.originalUrl,
  ]) {
    if (typeof h === 'string' && h.trim()) {
      candidates.push(h);
    }
  }

  // 5. Original req.url pathname if it already points to a real /api/* endpoint
  candidates.push(url.pathname);

  for (const c of candidates) {
    const normalized = normalizeApiPath(c);
    if (normalized) {
      url.pathname = normalized;
      return url;
    }
  }

  return url;
}

module.exports = async function handler(req, res) {
  try {
    const url = resolveOriginalUrl(req);
    await handleApi(req, res, url);
  } catch (err) {
    console.error('Vercel API error:', err);
    if (!res.headersSent) {
      const status = err.status || 500;
      sendError(
        res,
        status,
        status < 500 ? err.message : 'Internal server error.',
        err.code || 'INTERNAL_ERROR'
      );
    } else {
      res.end();
    }
  }
};
