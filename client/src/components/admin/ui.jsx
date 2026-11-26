import { useEffect } from 'react';

/** `.modal-overlay` used by every admin page. Closes with Escape (and backdrop unless disabled). */
export function Modal({ open, onClose, children, closeOnBackdrop = true, className = 'modal', id }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div
      className={'modal-overlay' + (open ? ' open' : '')}
      id={id}
      onClick={(e) => { if (closeOnBackdrop && e.target === e.currentTarget) onClose(); }}
    >
      {open && <div className={className}>{children}</div>}
    </div>
  );
}

/**
 * Success / error message box.
 * variant 'long' → alert-success / alert-error (penerbitan, logs)
 * variant 'short' → alert-ok / alert-err (media, terma, tags)
 */
export function Alert({ msg, variant = 'short' }) {
  if (!msg?.text) return null;
  const ok = msg.type === 'ok';
  const cls = variant === 'long' ? (ok ? 'alert-success' : 'alert-error') : (ok ? 'alert-ok' : 'alert-err');
  return (
    <div className={'alert ' + cls}>
      <i className={'ti ' + (ok ? 'ti-circle-check' : 'ti-alert-circle')}></i> {msg.text}
    </div>
  );
}

/** Numbered pager used by media / terma / tags (".pager"). */
export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  const items = [];
  for (let i = 1; i <= pages; i++) {
    if (pages > 7 && Math.abs(i - page) > 2 && i !== 1 && i !== pages) {
      if (i === 2 || i === pages - 1) items.push(<span key={`d${i}`} className="dots">…</span>);
      continue;
    }
    items.push(i === page
      ? <span key={i} className="active">{i}</span>
      : <a key={i} href="#" onClick={(e) => { e.preventDefault(); onPage(i); }}>{i}</a>);
  }
  return <div className="pager">{items}</div>;
}

/** Prev / numbers / next pagination used by penerbitan & logs (".pagination"). */
export function Pagination({ page, pages, onPage, info, span = 2, all = false }) {
  if (pages <= 1) return null;
  const start = all ? 1 : Math.max(1, page - span);
  const end = all ? pages : Math.min(pages, page + span);
  const nums = [];
  for (let p = start; p <= end; p++) nums.push(p);
  const go = (p) => (e) => { e.preventDefault(); onPage(p); };
  return (
    <div className="pagination">
      {info && <span className="pg-info">{info}</span>}
      {page > 1 && <a href="#" className="pg-btn" onClick={go(page - 1)}><i className="ti ti-chevron-left"></i></a>}
      {nums.map((p) => <a key={p} href="#" className={'pg-btn' + (p === page ? ' active' : '')} onClick={go(p)}>{p}</a>)}
      {page < pages && <a href="#" className="pg-btn" onClick={go(page + 1)}><i className="ti ti-chevron-right"></i></a>}
    </div>
  );
}

export const fmtNum = (n) => Number(n || 0).toLocaleString('en-US');

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** PHP date('d M Y', strtotime($v)) */
export function dmy(v) {
  if (!v || String(v).startsWith('0000')) return '';
  const [y, m, d] = String(v).slice(0, 10).split('-');
  return `${d} ${MON[Number(m) - 1]} ${y}`;
}
/** PHP date('H:i', …) */
export const hm = (v) => (v ? String(v).slice(11, 16) : '');
export const hms = (v) => (v ? String(v).slice(11, 19) : '');

/** Read query-string filters into an object and write them back. */
export function useQueryState(params, setParams) {
  const get = (k, d = '') => params.get(k) ?? d;
  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined) next.delete(k);
      else next.set(k, v);
    });
    setParams(next);
  };
  return [get, set];
}
