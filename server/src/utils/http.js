export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Wrap an async route so thrown errors reach the error middleware. */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const str = (v) => (v === undefined || v === null ? '' : String(v)).trim();
export const int = (v, d = 0) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
};
export const orNull = (v) => {
  const s = str(v);
  return s === '' ? null : s;
};
export const page = (v) => Math.max(1, int(v, 1));
export const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
export const likeEscape = (s) => s.replace(/[\\%_]/g, (c) => '\\' + c);
