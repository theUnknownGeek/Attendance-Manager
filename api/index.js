'use strict';

const { handleApi, resolveApiUrl, sendError } = require('../lib/api');

module.exports = async function handler(req, res) {
  try {
    const url = resolveApiUrl(req);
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
