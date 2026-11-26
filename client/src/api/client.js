// Small fetch wrapper for the Express API (replaces the PHP endpoints).

async function request(method, path, body, { form } = {}) {
  const opts = { method, credentials: 'include', headers: {} };
  if (form) {
    opts.body = form; // FormData (file uploads)
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`/api${path}`, opts);
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  get: (path, params) => {
    const qs = params
      ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
      : '';
    return request('GET', path + (qs === '?' ? '' : qs));
  },
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
  postForm: (path, form) => request('POST', path, undefined, { form }),
  putForm: (path, form) => request('PUT', path, undefined, { form }),
};

/** Turn a <form> into a plain object (repeated names become arrays). */
export function formToObject(formEl) {
  const fd = new FormData(formEl);
  const out = {};
  for (const [k, v] of fd.entries()) {
    const key = k.endsWith('[]') ? k.slice(0, -2) : k;
    if (key in out) out[key] = [].concat(out[key], v);
    else out[key] = k.endsWith('[]') ? [v] : v;
  }
  return out;
}
