import { useEffect, useRef, useState } from 'react';

/**
 * Filters that apply themselves, shared by the admin list pages.
 *
 * Each page owns its own query-string scheme — some prefix their keys, some
 * page with `p` and others with `lp` or `up` — so what lives here is only the
 * part that is easy to get subtly wrong: the gap between a keystroke and the
 * request, and the row showing what is currently filtered.
 */

/**
 * A text filter that settles into the URL a moment after typing stops, so one
 * request goes out per pause rather than per letter.
 *
 * `applied` is the value in force (read from the URL); `apply` commits a new
 * one. `apply` is held in a ref, so callers may pass a fresh arrow each render
 * without restarting the timer and starving the update.
 *
 * `resetKey` discards the draft when the ground shifts under it — switching
 * tab, say — instead of carrying one tab's search into another.
 */
export function useDebouncedFilter(applied, apply, { delay = 300, resetKey = '' } = {}) {
  const [draft, setDraft] = useState(applied);

  const applyRef = useRef(apply);
  useEffect(() => { applyRef.current = apply; });

  // Follow the applied value when it changes elsewhere: a removed chip, a
  // cleared filter, a shared URL, a different tab.
  useEffect(() => { setDraft(applied); }, [applied, resetKey]);

  useEffect(() => {
    if (draft === applied) return undefined;
    const id = setTimeout(() => applyRef.current(draft), delay);
    return () => clearTimeout(id);
  }, [draft, applied, delay]);

  return [draft, setDraft];
}

/**
 * The filters in force right now, each one removable.
 *
 * The controls above say what *can* be filtered; this says what *is*, which is
 * what someone loses track of when a list looks unexpectedly short — or when
 * they open a colleague's link with filters already in it.
 */
export function FilterChips({ chips, onRemove, onClear, clearLabel = 'Kosongkan semua' }) {
  if (!chips || chips.length === 0) return null;
  return (
    <div className="filter-chips">
      {chips.map((c) => (
        <button
          key={c.key} type="button" className="filter-chip"
          onClick={() => onRemove(c)}
          title={`Buang penapis: ${c.label}`}
        >
          <span>{c.label}</span>
          <i className="ti ti-x" aria-hidden="true"></i>
          <span className="sr-only">Buang penapis</span>
        </button>
      ))}
      {chips.length > 1 && onClear && (
        <button type="button" className="filter-chip filter-chip-clear" onClick={onClear}>
          {clearLabel}
        </button>
      )}
    </div>
  );
}

/** Build the chip list from a field description, skipping the empty ones. */
export function chipsFrom(fields) {
  return fields
    .filter((f) => f && f.value)
    .map((f) => ({ key: f.key, label: f.label ?? f.value, value: f.value }));
}
