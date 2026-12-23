export function buildApiUrl(route, params = {}) {
  const cleanRoute = String(route || '').replace(/^\/+/, '').replace(/^api\//, '');
  const search = new URLSearchParams({ __path: cleanRoute });
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) {
      search.set(k, String(v));
    }
  }
  return `/api/index?${search.toString()}`;
}

async function request(url, options = {}) {
  const opts = {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export const api = {
  getState: () => request(buildApiUrl('state')),
  getDay: (date) => request(buildApiUrl('attendance/day', { date })),
  markAttendance: (payload) => request(buildApiUrl('attendance/mark'), { method: 'POST', body: payload }),
  lockDay: (date, allowPartial = false) =>
    request(buildApiUrl('attendance/lock'), { method: 'POST', body: { date, allowPartial } }),
  getMonthMatrix: (month) => request(buildApiUrl('attendance/month', { month })),
  getPayroll: (month) => request(buildApiUrl('payroll', { month })),
  getStaff: () => request(buildApiUrl('staff')),
  addStaff: (payload) => request(buildApiUrl('staff'), { method: 'POST', body: payload }),
  updateStaff: (id, payload) =>
    request(buildApiUrl(`staff/${encodeURIComponent(id)}`), { method: 'PUT', body: payload }),
  archiveStaff: (id) =>
    request(buildApiUrl(`staff/${encodeURIComponent(id)}/archive`), { method: 'POST' }),
  restoreStaff: (id) =>
    request(buildApiUrl(`staff/${encodeURIComponent(id)}/restore`), { method: 'POST' }),
  updateSettings: (payload) => request(buildApiUrl('settings'), { method: 'PUT', body: payload }),
  getAudit: () => request(buildApiUrl('audit')),
  restoreBackup: (jsonObj) =>
    request(buildApiUrl('backup/restore'), { method: 'POST', body: jsonObj }),
  loadDemo: () => request(buildApiUrl('demo/load'), { method: 'POST' }),
  clearDemo: () => request(buildApiUrl('demo/clear'), { method: 'POST' }),
};
