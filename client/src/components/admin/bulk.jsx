import { useEffect, useState } from 'react';

/**
 * Selecting rows and acting on them together, shared by the admin list pages.
 *
 * Each page keeps its own actions and its own permission rule for which rows
 * may be touched; what lives here is the selection itself, the bar, and the
 * CSV writing — the parts that would otherwise be repeated per page and drift.
 */

/**
 * Track which rows are selected.
 *
 * `resetKey` names the set of rows on screen — tab, page and filters. The
 * selection clears when it changes, so the count in the bar always refers to
 * records the reader can see rather than to something chosen three pages ago
 * and since forgotten.
 */
export function useRowSelection(resetKey) {
  const [selected, setSelected] = useState(() => new Set());
  useEffect(() => { setSelected(new Set()); }, [resetKey]);

  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const setMany = (ids, on) => setSelected((prev) => {
    const next = new Set(prev);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    return next;
  });

  return { selected, toggle, setMany, clear: () => setSelected(new Set()) };
}

/** The header checkbox: ticks and unticks everything selectable on the page. */
export function SelectAllTick({ ids, selected, setMany, label = 'Pilih semua rekod di halaman ini' }) {
  const all = ids.length > 0 && ids.every((id) => selected.has(id));
  const some = ids.some((id) => selected.has(id));
  return (
    <input
      type="checkbox" className="row-tick"
      checked={all}
      ref={(el) => { if (el) el.indeterminate = !all && some; }}
      disabled={ids.length === 0}
      onChange={() => setMany(ids, !all)}
      aria-label={label}
    />
  );
}

/** A row's checkbox. `disabled` marks a record this account may not act on. */
export function RowTick({ id, selected, toggle, disabled, label, title }) {
  return (
    <input
      type="checkbox" className="row-tick"
      checked={selected.has(id)}
      disabled={disabled}
      onChange={() => toggle(id)}
      aria-label={label}
      title={title}
    />
  );
}

/** The bar that appears once something is selected. */
export function BulkBar({ count, onClear, children }) {
  if (!count) return null;
  return (
    <div className="bulk-bar">
      <strong>{count} dipilih</strong>
      <span className="bulk-sep" aria-hidden="true"></span>
      {children}
      <button type="button" className="btn btn-ghost btn-sm bulk-cancel" onClick={onClear}>
        Batal pilihan
      </button>
    </div>
  );
}

/**
 * Write the chosen rows out as CSV.
 *
 * Every field is quoted, and one that opens with a formula character gets a
 * leading apostrophe: a title starting with "=" or "+" is otherwise evaluated
 * as a formula when the file is opened in Excel. The BOM is there so Excel
 * reads the file as UTF-8 rather than guessing a local codepage.
 */
const csvCell = (v) => {
  const t = v === null || v === undefined ? '' : String(v);
  const safe = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function downloadCsv(rows, columns, basename) {
  const body = [
    columns.map(([, head]) => csvCell(head)).join(','),
    ...rows.map((r) => columns.map(([key]) => csvCell(r[key])).join(',')),
  ].join('\r\n');

  const url = URL.createObjectURL(new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${basename}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
