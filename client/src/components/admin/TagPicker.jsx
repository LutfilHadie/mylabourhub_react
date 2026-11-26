import { useEffect, useRef, useState } from 'react';

/**
 * The searchable multi-select tag box from admin_penerbitan.php
 * (openTD / toggleTD / renderChips / updateHidden …).
 * Renders hidden inputs named `name` so the parent <form> posts the ids.
 */
export default function TagPicker({ prefix, name, allTags, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const wrap = useRef(null);

  useEffect(() => {
    const onDoc = (e) => {
      if (wrap.current && !wrap.current.contains(e.target)) { setOpen(false); setQ(''); }
    };
    document.addEventListener('click', onDoc);
    return () => document.removeEventListener('click', onDoc);
  }, []);

  const selected = new Map(value.map((t) => [Number(t.id_tag), t.tag_name_ms]));
  const toggle = (tag) => {
    const id = Number(tag.id_tag);
    if (selected.has(id)) onChange(value.filter((t) => Number(t.id_tag) !== id));
    else onChange([...value, { id_tag: id, tag_name_ms: tag.tag_name_ms }]);
  };
  const ql = q.trim().toLowerCase();
  const visible = allTags.filter((t) => !ql || (t.tag_name_ms || '').toLowerCase().includes(ql) || (t.tag_name_en || '').toLowerCase().includes(ql));

  return (
    <>
      <div id={`${prefix}_hidden_tags`}>
        {[...selected.keys()].map((id) => <input key={id} type="hidden" name={name} value={id} />)}
      </div>
      <div className="tags-selector-wrapper" id={`${prefix}_tags_wrapper`} ref={wrap}>
        <div className={'tags-input-box' + (open ? ' open' : '')} id={`${prefix}_tags_box`} onClick={() => setOpen(true)}>
          <div style={{ display: 'contents' }}>
            {[...selected.entries()].map(([id, label]) => (
              <span key={id} className="tag-chip-sel">
                {label}{' '}
                <span className="rm" onClick={(e) => { e.stopPropagation(); onChange(value.filter((t) => Number(t.id_tag) !== id)); }}>×</span>
              </span>
            ))}
          </div>
          <input
            type="text"
            className="tags-search-input"
            id={`${prefix}_tags_search`}
            placeholder={selected.size > 0 ? 'Tambah tag lagi...' : 'Taip untuk cari tag...'}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => setOpen(true)}
            autoComplete="off"
          />
          {selected.size > 0 && <span className="tag-cnt-badge" style={{ display: 'inline-block' }}>{selected.size}</span>}
        </div>
        <div className={'tags-dropdown' + (open ? ' open' : '')} id={`${prefix}_tags_dd`}>
          <div className="td-header">Klik untuk pilih / nyahpilih</div>
          {visible.map((t) => (
            <div key={t.id_tag} className={'tag-opt' + (selected.has(Number(t.id_tag)) ? ' sel' : '')} data-id={t.id_tag} onClick={() => toggle(t)}>
              <div className="chk"></div>
              <div>
                <div className="tn-ms">{t.tag_name_ms}</div>
                {t.tag_name_en && <div className="tn-en">{t.tag_name_en}</div>}
              </div>
            </div>
          ))}
          {visible.length === 0 && <div className="no-tags-result" style={{ display: 'block' }}>Tiada tag dijumpai.</div>}
        </div>
      </div>
    </>
  );
}
