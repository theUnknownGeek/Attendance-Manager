'use strict';

const { handleApi, sendError } = require('../lib/api');

function resolveOriginalUrl(req) {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const url = new URL(req.url || '/', `${proto}://${host}`);

  // Vercel rewrites replace req.url with /api/index.js — restore original /api/* path from __path
  const rawPaths = url.searchParams.getAll('__path');
  if (rawPaths.length > 0) {
    url.searchParams.delete('__path');
    const joined = rawPaths
      .flatMap((p) => String(p).split('/'))
      .map((seg) => seg.trim())
      .filter(Boolean)
      .join('/');
    url.pathname = `/api/${joined}`;
  } else if (url.pathname === '/api/index.js' || url.pathname === '/api/index') {
    const headerPath =
      req.headers['x-vercel-original-path'] ||
      req.headers['x-invoke-path'] ||
      req.headers['x-original-url'] ||
      '';
    if (
      typeof headerPath === 'string' &&
      headerPath.startsWith('/api/') &&
      !headerPath.startsWith('/api/index')
    ) {
      url.pathname = headerPath.split('?')[0];
    }
  }

  // Strip trailing slash (except root) so routes always match consistently
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\/+$/, '');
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
