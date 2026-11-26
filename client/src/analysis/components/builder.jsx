// Drag-and-drop building blocks shared by Tabulasi and Visualisasi
// (fields list → drop zones, like Tableau's shelves).
import { useState } from 'react';
import { AGGS, FILTER_OPS } from '../lib/charts.js';
import { typeIcon } from './common.jsx';

export function DatasetSelect({ list, value, onChange }) {
  return (
    <select className="fld" value={value || ''} onChange={(e) => onChange(Number(e.target.value) || null)}>
      <option value="">— Pilih set data —</option>
      {(list || []).map((d) => <option key={d.id} value={d.id}>{d.name} ({d.alias})</option>)}
    </select>
  );
}

/** Field list. Drag a field onto a zone, or click + to add it to the default zone. */
export function FieldList({ columns, onAdd }) {
  const [q, setQ] = useState('');
  const shown = columns.filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      {columns.length > 8 && <input className="fld fld-sm" placeholder="Cari lajur…" value={q} onChange={(e) => setQ(e.target.value)} />}
      <div className="field-list">
        <button type="button" className="field-item" draggable onDragStart={(e) => e.dataTransfer.setData('text/field', '*')} onClick={() => onAdd?.('*')}>
          <i className="ti ti-hash t-num"></i><span className="fi-name"><i>Bilangan rekod</i></span><i className="ti ti-plus fi-add"></i>
        </button>
        {shown.map((c) => (
          <button type="button" key={c.name} className="field-item" draggable title={`${c.name} (${c.type})`}
            onDragStart={(e) => e.dataTransfer.setData('text/field', c.name)} onClick={() => onAdd?.(c.name)}>
            <i className={'ti ' + typeIcon(c.type)}></i><span className="fi-name">{c.name}</span><i className="ti ti-plus fi-add"></i>
          </button>
        ))}
      </div>
    </>
  );
}

export function DropZone({ label, hint, children, onDrop, empty }) {
  const [over, setOver] = useState(false);
  return (
    <div>
      <div className="zone-label" style={{ marginBottom: 5 }}>{label}{hint && <span style={{ fontWeight: 400, fontSize: 10.5 }}>{hint}</span>}</div>
      <div className={'drop-zone' + (over ? ' over' : '')}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.getData('text/field'); if (f) onDrop(f); }}>
        {empty ? <span className="ph-txt">Seret lajur ke sini</span> : children}
      </div>
    </div>
  );
}

export function DimPill({ name, onRemove }) {
  return <span className="pill"><span className="pn">{name === '*' ? 'Bilangan rekod' : name}</span><button type="button" onClick={onRemove} title="Buang"><i className="ti ti-x"></i></button></span>;
}

export function MeasurePill({ m, onChange, onRemove }) {
  return (
    <span className="pill measure">
      {m.column !== '*' && (
        <select value={m.agg} onChange={(e) => onChange({ ...m, agg: e.target.value })}>
          {Object.entries(AGGS).map(([k, a]) => <option key={k} value={k}>{a.label.split(' (')[0]}</option>)}
        </select>
      )}
      <span className="pn">{m.column === '*' ? 'Bilangan rekod' : m.column}</span>
      <button type="button" onClick={onRemove} title="Buang"><i className="ti ti-x"></i></button>
    </span>
  );
}

export function FilterEditor({ columns, filters, onChange }) {
  const set = (i, patch) => onChange(filters.map((f, k) => (k === i ? { ...f, ...patch } : f)));
  return (
    <>
      {filters.map((f, i) => (
        <div className="filter-row" key={i}>
          <span className="fl">Penapis {i + 1}</span>
          <button type="button" className="rm" onClick={() => onChange(filters.filter((_x, k) => k !== i))}><i className="ti ti-x"></i></button>
          <select className="fld fld-sm" value={f.column} onChange={(e) => set(i, { column: e.target.value })}>
            {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
          <select className="fld fld-sm" value={f.op} onChange={(e) => set(i, { op: e.target.value })}>
            {Object.entries(FILTER_OPS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {!['null', 'notnull'].includes(f.op) && (
            <input className="fld fld-sm full" value={f.value ?? ''} placeholder={f.op === 'in' ? 'nilai1, nilai2, …' : 'nilai'} onChange={(e) => set(i, { value: e.target.value })} />
          )}
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" disabled={!columns.length} onClick={() => onChange([...filters, { column: columns[0]?.name, op: 'eq', value: '' }])}>
        <i className="ti ti-filter-plus"></i> Tambah penapis
      </button>
    </>
  );
}

export const defaultAgg = (columns, name) => (name === '*' ? 'count' : columns.find((c) => c.name === name)?.type === 'number' ? 'sum' : 'countd');
