import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import AdminLayout from '../../components/admin/AdminLayout.jsx';
import TagPicker from '../../components/admin/TagPicker.jsx';
import { Alert, Modal, Pagination, dmy, fmtNum } from '../../components/admin/ui.jsx';
import { useDebouncedFilter, FilterChips, chipsFrom } from '../../components/admin/filters.jsx';
import { thumbUrl } from '../../utils/publications.js';
import css from './AdminPublications.css?inline';

// Converted from admin/admin_penerbitan.php

/**
 * Export the chosen rows as CSV.
 *
 * Every field is quoted, and one that opens with a formula character gets a
 * leading apostrophe: a title starting with "=" or "+" is otherwise evaluated
 * as a formula when the file is opened in Excel. The BOM is there so Excel
 * reads the file as UTF-8 rather than guessing a local codepage.
 */
const CSV_COLS = [
  ['id_auto', 'ID'], ['title_ms', 'Tajuk (BM)'], ['title_en', 'Tajuk (EN)'],
  ['year', 'Tahun'], ['theme', 'Tema'], ['frequency', 'Kekerapan'],
  ['status', 'Status'], ['released_date', 'Tarikh Edaran'],
  ['url_ms', 'URL (BM)'], ['url_en', 'URL (EN)'],
];

const csvCell = (v) => {
  const t = v === null || v === undefined ? '' : String(v);
  const safe = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
  return `"${safe.replace(/"/g, '""')}"`;
};

function downloadCsv(rows, table) {
  const body = [
    CSV_COLS.map(([, head]) => csvCell(head)).join(','),
    ...rows.map((r) => CSV_COLS.map(([key]) => csvCell(r[key])).join(',')),
  ].join('\r\n');

  const url = URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${table}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}


const MONTHS_FULL = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogs', 'Sep', 'Okt', 'Nov', 'Dis'];
const YEARS = (() => { const out = []; for (let y = new Date().getFullYear(); y >= 2010; y--) out.push(y); return out; })();
const STATUS_OPTS = [['draft', '📁 Draft'], ['publish', '🌍 Publish'], ['scheduled', '⏱ Scheduled'], ['archived', '📦 Archived']];
const COMPS = [
  { id: 'penerbitan', label: 'Penerbitan DOSM', desc: 'Laporan utama PDF', icon: '📄', name: 'has_penerbitan' },
  { id: 'infografik', label: 'Infografik', desc: 'Ringkasan visual', icon: '📊', name: 'has_infografik' },
  { id: 'nota', label: 'Nota Teknikal', desc: 'Huraian metodologi', icon: '🔬', name: 'has_nota' },
  { id: 'newsletter', label: 'Newsletter', desc: 'Buletin berkala', icon: '🗞️', name: 'has_newsletter', superOnly: true },
  { id: 'piawaian', label: 'Piawaian Klasifikasi', desc: 'Standard & klasifikasi', icon: '📋', name: 'has_piawaian', superOnly: true },
  { id: 'kertas', label: 'Kertas Kajian', desc: 'Kajian & penyelidikan', icon: '🔭', name: 'has_kertas' },
];

// ── small pieces ──────────────────────────────────────────────────────────────
function Upload({ name, icon = '📁', text = 'Klik atau seret gambar', hint, small }) {
  const [preview, setPreview] = useState(null);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  return (
    <>
      <div className="upload-zone">
        <div className="uz-icon">{icon}</div>
        <p style={{ fontSize: small ? '11px' : '12px', fontWeight: 600, color: '#475569' }}>{text}</p>
        {hint && <p style={{ fontSize: '11px', color: 'var(--muted)' }}>{hint}</p>}
        <input type="file" name={name} accept="image/*" onChange={(e) => setPreview(e.target.files?.[0] ? URL.createObjectURL(e.target.files[0]) : null)} />
      </div>
      <img className="img-prev" src={preview || undefined} alt="" style={{ display: preview ? 'block' : 'none' }} />
    </>
  );
}

function DualUpload({ nameMs, nameEn, text = 'Klik atau seret', textEn = 'Click or drag' }) {
  return (
    <div className="dual-upload-grid">
      <div>
        <div className="dual-upload-label"><span className="lang-tag lang-tag-ms">BM</span> Versi Bahasa Malaysia</div>
        <Upload name={nameMs} icon="🖼️" text={text} small />
      </div>
      <div>
        <div className="dual-upload-label"><span className="lang-tag lang-tag-en">EN</span> English Version</div>
        <Upload name={nameEn} icon="🖼️" text={textEn} small />
      </div>
    </div>
  );
}

function ThemeSelect({ prefix, name, newName, themes, managedTheme, isSuper, defaultValue, extraTheme }) {
  const list = useMemo(() => {
    const l = [...themes];
    if (!l.includes(managedTheme)) l.unshift(managedTheme);
    if (extraTheme && !l.includes(extraTheme)) l.push(extraTheme);
    return l;
  }, [themes, managedTheme, extraTheme]);
  const [val, setVal] = useState(defaultValue ?? (!isSuper ? managedTheme : ''));
  return (
    <div className="form-group">
      <label>Tema {!isSuper && <i className="ti ti-lock" style={{ fontSize: '11px', color: 'var(--muted)' }} title="Dikunci untuk Admin"></i>}</label>
      <select name={name} className="form-input" id={`${prefix}_theme_sel`} value={val} onChange={(e) => setVal(e.target.value)}>
        <option value="">-- Pilih Tema --</option>
        {list.map((t) => {
          const locked = !isSuper && t !== managedTheme;
          return <option key={t} value={t} disabled={locked}>{t}{locked ? ' 🔒' : ''}</option>;
        })}
        <option value="TEMA_BAHARU" disabled={!isSuper} style={{ fontWeight: 700, color: '#16a34a' }}>+ Cipta Tema Baharu... {!isSuper ? '🔒' : ''}</option>
      </select>
      {!isSuper && (
        <p className="lock-hint"><i className="ti ti-lock"></i> {prefix === 'add'
          ? `Akaun Admin hanya boleh menambah rekod bertema "${managedTheme}".`
          : `Tema dikunci kepada "${managedTheme}" untuk akaun Admin.`}</p>
      )}
      <div className={'new-theme-box' + (val === 'TEMA_BAHARU' ? ' show' : '')} id={`${prefix}_new_theme_box`}>
        <label style={{ fontSize: '12px', fontWeight: 700, color: '#166534', marginBottom: '5px', display: 'block' }}>Nama Tema Baharu</label>
        <input type="text" name={newName} className="form-input" placeholder="Cth: Gaji & Upah" required={val === 'TEMA_BAHARU'} />
      </div>
    </div>
  );
}

function SameTitle({ prefix, labelMs, labelEn }) {
  const [same, setSame] = useState(true);
  return (
    <>
      <label className="same-title-toggle" style={{ marginBottom: '10px' }}>
        <input type="checkbox" name={`${prefix}_same_title`} checked={same} onChange={(e) => setSame(e.target.checked)} />
        <i className="ti ti-copy" style={{ fontSize: '14px' }}></i> Gunakan tajuk yang sama seperti Penerbitan DOSM
      </label>
      <div className={'alt-title-box' + (same ? '' : ' show')}>
        <div className="form-row" style={{ marginBottom: '12px' }}>
          <div className="form-group"><label>{labelMs}</label><input type="text" name={`${prefix}_title_ms`} className="form-input" placeholder="Tajuk berbeza..." /></div>
          <div className="form-group"><label>{labelEn}</label><input type="text" name={`${prefix}_title_en`} className="form-input" placeholder="Different title..." /></div>
        </div>
      </div>
    </>
  );
}

function QuarterMonth({ prefix, frequency, quarterName, monthName, quarter, month, long }) {
  return (
    <div className="form-row" id={`${prefix}_qm_row`}>
      <div className="form-group" style={{ display: frequency === 'Suku Tahunan' ? 'block' : 'none' }}>
        <label>Suku Tahun</label>
        <select name={quarterName} className="form-input" defaultValue={quarter ?? ''}>
          <option value="">-- Tidak Berkaitan --</option>
          {[1, 2, 3, 4].map((q) => (
            <option key={q} value={q}>{long ? `Q${q} — Suku ${['Pertama', 'Kedua', 'Ketiga', 'Keempat'][q - 1]}` : `Q${q}`}</option>
          ))}
        </select>
      </div>
      <div className="form-group" style={{ display: frequency === 'Bulanan' ? 'block' : 'none' }}>
        <label>Bulan</label>
        <select name={monthName} className="form-input" defaultValue={month ?? ''}>
          <option value="">-- Tidak Berkaitan --</option>
          {MONTHS_FULL.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
      </div>
    </div>
  );
}

// ── Add modal ─────────────────────────────────────────────────────────────────
function AddForm({ meta, isSuper, managedTheme, onClose, onSaved }) {
  const [comps, setComps] = useState({});
  const [frequency, setFrequency] = useState('Tahunan');
  const [tags, setTags] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.postForm('/admin/publications', new FormData(e.currentTarget));
      onSaved({ type: 'ok', text: res.message });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="modal-head">
        <h3><i className="ti ti-plus"></i> Tambah Keluaran Baharu</h3>
        <button className="modal-close" onClick={onClose} title="Tutup" type="button"><i className="ti ti-x"></i></button>
      </div>
      <form onSubmit={submit} encType="multipart/form-data">
        <div className="modal-body">
          {error && <div className="alert alert-error"><i className="ti ti-alert-circle"></i> {error}</div>}
          <div className="modal-section">Maklumat Induk Keluaran</div>
          <div className="form-row">
            <div className="form-group">
              <label>Tajuk (BM) <span className="req">*</span></label>
              <input type="text" name="title_ms" className="form-input" placeholder="Cth: Statistik Tenaga Buruh, Jan 2026" required />
            </div>
            <div className="form-group">
              <label>Title (EN) <span className="req">*</span></label>
              <input type="text" name="title_en" className="form-input" placeholder="Eg: Labour Force Statistics, Jan 2026" required />
            </div>
          </div>
          <div className="form-row-3">
            <div className="form-group">
              <label>Tahun <span className="req">*</span></label>
              <select name="year" className="form-input" required>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select>
            </div>
            <div className="form-group">
              <label>Kekerapan <span className="req">*</span></label>
              <select name="frequency" className="form-input" value={frequency} onChange={(e) => setFrequency(e.target.value)} required>
                {meta.freqOptions.map((fo) => <option key={fo} value={fo}>{fo}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Tarikh Edaran <span className="req">*</span></label>
              <input type="date" name="released_date" className="form-input" required />
            </div>
          </div>
          <QuarterMonth prefix="add" frequency={frequency} quarterName="quarter" monthName="month" long />
          <div className="form-row">
            <ThemeSelect prefix="add" name="theme_select" newName="new_theme_input" themes={meta.allThemes} managedTheme={managedTheme} isSuper={isSuper} />
            <div className="form-group">
              <label>Status <span className="req">*</span></label>
              <select name="status" className="form-input" required>{STATUS_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </div>
          </div>

          <div className="modal-section" style={{ marginTop: '8px' }}>
            Pilih Komponen Keluaran <span style={{ fontWeight: 400, color: 'var(--muted)', textTransform: 'none' }}>(pilih satu atau lebih)</span>
          </div>
          <div className="comp-grid">
            {COMPS.filter((c) => isSuper || !c.superOnly).map((c) => (
              <div key={c.id} className={'comp-card' + (comps[c.id] ? ' selected' : '')} id={`cc_${c.id}`} onClick={() => setComps((s) => ({ ...s, [c.id]: !s[c.id] }))}>
                <input type="checkbox" name={c.name} checked={!!comps[c.id]} readOnly />
                <div className="cc-check"><i className="ti ti-check" style={{ fontSize: '10px' }}></i></div>
                <div className="cc-icon">{c.icon}</div>
                <div className="cc-label">{c.label}</div>
                <div className="cc-desc">{c.desc}</div>
              </div>
            ))}
          </div>

          <div className={'comp-section' + (comps.penerbitan ? ' show' : '')} id="cs_penerbitan">
            <div className="comp-section-head"><span>📄</span> Butiran Penerbitan DOSM</div>
            <div className="form-row">
              <div className="form-group"><label>URL / PDF (BM)</label><input type="url" name="pub_url_ms" className="form-input" placeholder="https://..." /></div>
              <div className="form-group"><label>URL / PDF (EN)</label><input type="url" name="pub_url_en" className="form-input" placeholder="https://..." /></div>
            </div>
            <div className="form-group">
              <label>Cover / Thumbnail</label>
              <Upload name="pub_thumbnail" hint="PNG, JPG, WEBP" />
            </div>
          </div>

          <div className={'comp-section' + (comps.infografik ? ' show' : '')} id="cs_infografik">
            <div className="comp-section-head"><span>📊</span> Butiran Infografik</div>
            <SameTitle prefix="info" labelMs="Tajuk Infografik (BM)" labelEn="Infographic Title (EN)" />
            <div className="form-row">
              <div className="form-group"><label>URL Infografik (BM)</label><input type="url" name="info_url_ms" className="form-input" placeholder="https://..." /></div>
              <div className="form-group"><label>Infographic URL (EN)</label><input type="url" name="info_url_en" className="form-input" placeholder="https://..." /></div>
            </div>
            <div className="form-group" style={{ marginTop: '10px' }}>
              <label>Thumbnail</label>
              <DualUpload nameMs="info_thumbnail_ms" nameEn="info_thumbnail_en" />
            </div>
          </div>

          <div className={'comp-section' + (comps.nota ? ' show' : '')} id="cs_nota">
            <div className="comp-section-head"><span>🔬</span> Butiran Nota Teknikal</div>
            <SameTitle prefix="nota" labelMs="Tajuk Nota Teknikal (BM)" labelEn="Technical Note Title (EN)" />
            <div className="form-row">
              <div className="form-group"><label>URL Nota Teknikal (BM)</label><input type="url" name="nota_url_ms" className="form-input" placeholder="https://..." /></div>
              <div className="form-group"><label>Technical Note URL (EN)</label><input type="url" name="nota_url_en" className="form-input" placeholder="https://..." /></div>
            </div>
            <div className="form-group" style={{ marginTop: '10px' }}>
              <label>Thumbnail</label>
              <DualUpload nameMs="nota_thumbnail_ms" nameEn="nota_thumbnail_en" />
            </div>
          </div>

          {isSuper && (
            <div className={'comp-section' + (comps.newsletter ? ' show' : '')} id="cs_newsletter">
              <div className="comp-section-head"><span>🗞️</span> Butiran Newsletter</div>
              <SameTitle prefix="nl" labelMs="Tajuk Newsletter (BM)" labelEn="Newsletter Title (EN)" />
              <div className="series-id-row">
                <label><i className="ti ti-hash" style={{ fontSize: '13px' }}></i> No. Siri Rasmi (Series ID)</label>
                <input type="text" name="series_id" className="form-input" placeholder="Cth: DOSM/BPK/2.2/5.1/4 (2025)" style={{ fontFamily: 'monospace', fontSize: '13px' }} />
                <p className="series-hint">Nombor siri rasmi yang dikeluarkan oleh Jabatan. Kosongkan jika tidak berkaitan.</p>
              </div>
              <div className="form-row" style={{ marginTop: '10px' }}>
                <div className="form-group"><label>URL Newsletter (BM)</label><input type="url" name="nl_url_ms" className="form-input" placeholder="https://..." /></div>
                <div className="form-group"><label>Newsletter URL (EN)</label><input type="url" name="nl_url_en" className="form-input" placeholder="https://..." /></div>
              </div>
              <div className="form-group" style={{ marginTop: '10px' }}>
                <label>Cover Newsletter</label>
                <Upload name="nl_thumbnail" icon="📰" />
              </div>
            </div>
          )}

          {isSuper && (
            <div className={'comp-section' + (comps.piawaian ? ' show' : '')} id="cs_piawaian">
              <div className="comp-section-head"><span>📋</span> Butiran Piawaian Klasifikasi</div>
              <SameTitle prefix="piawaian" labelMs="Tajuk Piawaian (BM)" labelEn="Classification Title (EN)" />
              <div className="form-row">
                <div className="form-group"><label>URL Piawaian (BM)</label><input type="url" name="piawaian_url_ms" className="form-input" placeholder="https://..." /></div>
                <div className="form-group"><label>Classification URL (EN)</label><input type="url" name="piawaian_url_en" className="form-input" placeholder="https://..." /></div>
              </div>
            </div>
          )}

          <div className={'comp-section' + (comps.kertas ? ' show' : '')} id="cs_kertas">
            <div className="comp-section-head"><span>🔭</span> Butiran Kertas Kajian</div>
            <SameTitle prefix="kertas" labelMs="Tajuk Kertas Kajian (BM)" labelEn="Research Paper Title (EN)" />
            <div className="form-row">
              <div className="form-group"><label>URL Kertas Kajian (BM)</label><input type="url" name="kertas_url_ms" className="form-input" placeholder="https://..." /></div>
              <div className="form-group"><label>Research Paper URL (EN)</label><input type="url" name="kertas_url_en" className="form-input" placeholder="https://..." /></div>
            </div>
          </div>

          <div className="modal-section" style={{ marginTop: '4px' }}>
            Tags Carian <span style={{ fontWeight: 400, color: 'var(--muted)', textTransform: 'none' }}>(digunakan untuk semua komponen)</span>
          </div>
          <div className="form-group">
            <TagPicker prefix="add" name="document_tags" allTags={meta.allTags} value={tags} onChange={setTags} />
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}><i className="ti ti-check"></i> Simpan Semua Rekod</button>
        </div>
      </form>
    </>
  );
}

// ── Edit modal ────────────────────────────────────────────────────────────────
function EditForm({ rec, table, meta, isSuper, managedTheme, onClose, onSaved }) {
  const f = meta.flags;
  const [frequency, setFrequency] = useState(rec.frequency || 'Tahunan');
  const [tags, setTags] = useState(rec.tags || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.putForm(`/admin/publications/${encodeURIComponent(table)}/${rec.id_auto}`, new FormData(e.currentTarget));
      onSaved({ type: 'ok', text: res.message });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const released = rec.released_date && !String(rec.released_date).startsWith('0000') ? String(rec.released_date).slice(0, 10) : '';

  return (
    <>
      <div className="modal-head">
        <h3><i className="ti ti-edit"></i> Kemaskini Rekod</h3>
        <button className="modal-close" onClick={onClose} title="Tutup" type="button"><i className="ti ti-x"></i></button>
      </div>
      <form onSubmit={submit} encType="multipart/form-data" id="edit-form">
        <div className="modal-body">
          {error && <div className="alert alert-error"><i className="ti ti-alert-circle"></i> {error}</div>}
          <div className="modal-section">Maklumat Rekod</div>
          <div className="form-row">
            <div className="form-group">
              <label>Tajuk (BM) <span className="req">*</span></label>
              <input type="text" name="edit_title_ms" className="form-input" defaultValue={rec.title_ms || ''} required />
            </div>
            <div className="form-group">
              <label>Title (EN) <span className="req">*</span></label>
              <input type="text" name="edit_title_en" className="form-input" defaultValue={rec.title_en || ''} required />
            </div>
          </div>
          <div className="form-row-3">
            <div className="form-group">
              <label>Tahun</label>
              <select name="edit_year" className="form-input" defaultValue={String(rec.year ?? '')}>
                {!YEARS.includes(Number(rec.year)) && rec.year && <option value={rec.year}>{rec.year}</option>}
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Kekerapan</label>
              <select name="edit_frequency" className="form-input" value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                {meta.freqOptions.map((fo) => <option key={fo} value={fo}>{fo}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Tarikh Edaran</label>
              <input type="date" name="edit_released_date" className="form-input" defaultValue={released} />
            </div>
          </div>
          <QuarterMonth prefix="edit" frequency={frequency} quarterName="edit_quarter" monthName="edit_month" quarter={rec.quarter} month={rec.month} />
          <div className="form-row" id="edit_theme_row">
            {f.HAS_THEME.includes(table) ? (
              <ThemeSelect
                prefix="edit" name="edit_theme_select" newName="edit_new_theme"
                themes={meta.allThemes} managedTheme={managedTheme} isSuper={isSuper}
                defaultValue={rec.theme || ''} extraTheme={rec.theme}
              />
            ) : <div />}
            <div className="form-group">
              <label>Status</label>
              <select name="edit_status" className="form-input" defaultValue={rec.status || 'draft'}>
                {STATUS_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>URL / PDF (BM)</label><input type="url" name="edit_url_ms" className="form-input" placeholder="https://..." defaultValue={rec.url_ms || ''} /></div>
            <div className="form-group"><label>URL / PDF (EN)</label><input type="url" name="edit_url_en" className="form-input" placeholder="https://..." defaultValue={rec.url_en || ''} /></div>
          </div>

          {f.HAS_SERIES.includes(table) && (
            <div id="edit_series_row">
              <div className="series-id-row">
                <label><i className="ti ti-hash" style={{ fontSize: '13px' }}></i> No. Siri Rasmi (Series ID)</label>
                <input type="text" name="edit_series_id" className="form-input" defaultValue={rec.series_id || ''} placeholder="Cth: DOSM/BPK/2.2/5.1/4 (2025)" style={{ fontFamily: 'monospace', fontSize: '13px' }} />
                <p className="series-hint">Nombor siri rasmi yang dikeluarkan oleh Jabatan.</p>
              </div>
            </div>
          )}

          {f.HAS_THUMB.includes(table) && (
            <div className="form-group" style={{ marginTop: '4px' }}>
              <label>Gantikan Thumbnail (kosongkan jika tidak tukar)</label>
              <Upload name="edit_thumbnail" text="Klik untuk pilih gambar baru" />
            </div>
          )}
          {f.HAS_THUMB_DUAL.includes(table) && (
            <div className="form-group" style={{ marginTop: '4px' }}>
              <label>Gantikan Thumbnail (kosongkan mana yang tidak tukar)</label>
              <DualUpload nameMs="edit_thumbnail_ms" nameEn="edit_thumbnail_en" text="Klik untuk pilih gambar baru" textEn="Click to choose new image" />
            </div>
          )}

          <div className="modal-section">Tags Carian</div>
          <div className="form-group">
            <TagPicker prefix="edit" name="edit_tags" allTags={meta.allTags} value={tags} onChange={setTags} />
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}><i className="ti ti-check"></i> Simpan Perubahan</button>
        </div>
      </form>
    </>
  );
}

function Thumb({ src }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <div className="thumb-placeholder"><i className="ti ti-photo-off"></i></div>;
  return <img src={src} className="thumb-sm" alt="" onError={() => setBroken(true)} />;
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function AdminPublications() {
  usePageStyles(css, 'AdminPublications');
  useDocumentTitle('Pengurusan Penerbitan — MyLabourHub Admin');
  const [params, setParams] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const [modal, setModal] = useState(params.get('tambah') === '1' ? { kind: 'add' } : null);
  const [reload, setReload] = useState(0);

  const tab = params.get('tab') || 'penerbitan-dosm';
  const filters = { s: params.get('s') || '', f_year: params.get('f_year') || '', f_status: params.get('f_status') || '', f_tema: params.get('f_tema') || '' };
  const page = Number(params.get('p') || 1);

  useEffect(() => { api.get('/admin/publications-meta').then(setMeta).catch(() => {}); }, [reload]);

  useEffect(() => {
    let alive = true;
    api.get(`/admin/publications/${encodeURIComponent(tab)}`, { p: page, ...filters })
      .then((d) => { if (alive) setData(d); })
      .catch((err) => { if (alive) { setData(null); setMsg({ type: 'err', text: err.message }); } });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, page, filters.s, filters.f_year, filters.f_status, filters.f_tema, reload]);

  // ?tambah=1 (old admin_add.php link) opens the add modal once
  useEffect(() => {
    if (params.get('tambah') === '1') {
      setModal({ kind: 'add' });
      const next = new URLSearchParams(params);
      next.delete('tambah');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const setQuery = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };

  /** Change a filter: always back to page 1, and without a history entry per keystroke. */
  const applyFilter = useCallback((patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    next.delete('p');
    setParams(next, { replace: true });
  }, [params, setParams]);

  const [draftSearch, setDraftSearch] = useDebouncedFilter(
    filters.s, (v) => applyFilter({ s: v }), { resetKey: tab },
  );

  const STATUS_LABEL = { draft: 'Draft', publish: 'Publish', scheduled: 'Scheduled', archived: 'Archived' };
  const activeFilters = chipsFrom([
    { key: 's', value: filters.s, label: `Cari: "${filters.s}"` },
    { key: 'f_year', value: filters.f_year, label: `Tahun ${filters.f_year}` },
    { key: 'f_status', value: filters.f_status, label: STATUS_LABEL[filters.f_status] || filters.f_status },
    { key: 'f_tema', value: filters.f_tema },
  ]);

  // ── Bulk selection ────────────────────────────────────────────────────────
  // Scoped to the rows on screen: it clears whenever the visible set changes,
  // so the count in the action bar always refers to records the reader can see
  // rather than to something selected three pages ago.
  const [selected, setSelected] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulk, setConfirmBulk] = useState(null);
  useEffect(() => {
    setSelected(new Set());
  }, [tab, page, filters.s, filters.f_year, filters.f_status, filters.f_tema]);

  const toggleOne = (id) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const runBulk = async (action, value, refresh) => {
    setBulkBusy(true);
    try {
      const res = await api.post(`/admin/publications/${encodeURIComponent(tab)}/bulk`, {
        ids: [...selected], action, value,
      });
      setMsg({ type: res.changed ? 'ok' : 'err', text: res.message });
      setSelected(new Set());
      setReload((r) => r + 1);
      refresh?.();
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBulkBusy(false);
      setConfirmBulk(null);
    }
  };

  const closeModal = useCallback(() => setModal(null), []);
  const saved = (refresh) => (m) => {
    setModal(null);
    setMsg(m);
    setReload((r) => r + 1);
    refresh();
  };

  const del = async (rec, refresh) => {
    if (!window.confirm('Padam rekod ini? Tindakan tidak boleh dibatalkan.')) return;
    try {
      const res = await api.del(`/admin/publications/${encodeURIComponent(tab)}/${rec.id_auto}`);
      setMsg({ type: 'ok', text: res.message });
      setReload((r) => r + 1);
      refresh();
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    }
  };

  useEffect(() => { document.body.style.overflow = modal ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [modal]);

  return (
    <AdminLayout
      title="Pengurusan Penerbitan"
      active="penerbitan"
      openNav="penerbitan"
      actions={({ isSuper }) => (
        <button className="btn btn-primary" onClick={() => setModal({ kind: 'add' })}>
          <i className={'ti ' + (isSuper ? 'ti-plus' : 'ti-briefcase')}></i> {isSuper ? 'Tambah Rekod' : 'Tambah Penawaran Buruh'}
        </button>
      )}
    >
      {({ isSuper, managedTheme, summary, refresh }) => {
        const categories = summary?.categories || {};
        const info = categories[tab] || { label: tab, icon: 'ti-book', color: '#185FA5' };
        const flags = meta?.flags;
        const hasTheme = flags?.HAS_THEME.includes(tab);
        const showThumb = flags && (flags.HAS_THUMB.includes(tab) || flags.HAS_THUMB_DUAL.includes(tab));
        const isDual = flags?.HAS_THUMB_DUAL.includes(tab);
        const anyFilter = filters.s || filters.f_year || filters.f_status || filters.f_tema;
        const records = data?.records || [];
        const selectable = records.filter((r) => isSuper || (hasTheme && (r.theme ?? '') === managedTheme));
        const allOnPage = selectable.length > 0 && selectable.every((r) => selected.has(r.id_auto));
        const someOnPage = selectable.some((r) => selected.has(r.id_auto));
        const chosen = records.filter((r) => selected.has(r.id_auto));
        const toggleAll = () => setSelected((prev) => {
          const next = new Set(prev);
          if (allOnPage) selectable.forEach((r) => next.delete(r.id_auto));
          else selectable.forEach((r) => next.add(r.id_auto));
          return next;
        });

        return (
          <>
            <div className="page-header">
              <div>
                <h1>Pengurusan Penerbitan</h1>
                <p>Urus semua rekod penerbitan, infografik, dan keluaran DOSM.</p>
              </div>
              <button className="btn btn-primary" onClick={() => setModal({ kind: 'add' })}>
                <i className={'ti ' + (isSuper ? 'ti-plus' : 'ti-briefcase')}></i> {isSuper ? 'Tambah Rekod Baharu' : 'Tambah Penawaran Buruh'}
              </button>
            </div>

            {!isSuper && (
              <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 18px', border: '1px solid #f3dba8', background: '#FAEEDA' }}>
                <i className="ti ti-shield-lock" style={{ fontSize: '22px', color: '#854F0B', flexShrink: 0 }}></i>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: '13px', color: '#854F0B' }}>Akses Terhad — Admin</strong>
                  <p style={{ fontSize: '12.5px', color: 'var(--muted)', lineHeight: 1.5 }}>
                    Anda boleh melihat semua rekod di semua tab. Walau bagaimanapun, anda hanya boleh <strong>menambah, mengemaskini atau memadam</strong> rekod bertema <strong>"{managedTheme}"</strong>. Rekod lain dipaparkan sebagai <em>lihat sahaja</em>.
                  </p>
                </div>
              </div>
            )}

            <Alert msg={msg} variant="long" />

            <div className="cat-tabs">
              {Object.entries(categories).map(([table, c]) => {
                const isActive = tab === table;
                return (
                  <a
                    key={table}
                    href={`?tab=${table}`}
                    onClick={(e) => { e.preventDefault(); setParams({ tab: table }); }}
                    className={'cat-tab' + (isActive ? ' active' : '')}
                    style={isActive ? { background: c.color } : undefined}
                  >
                    <i className={'ti ' + c.icon}></i> {c.label} <span className="cnt">{fmtNum(summary?.stats?.[table])}</span>
                  </a>
                );
              })}
            </div>

            <div className="panel">
              <div className="pb" style={{ padding: '14px 18px' }}>
                <form onSubmit={(e) => e.preventDefault()}>
                  <div className="filter-bar">
                    <div className="fg">
                      <label htmlFor="pub-search">Cari</label>
                      <input
                        id="pub-search" type="search" className="fi" placeholder="Tajuk rekod..."
                        value={draftSearch}
                        onChange={(e) => setDraftSearch(e.target.value)}
                        style={{ minWidth: '200px' }}
                      />
                    </div>
                    <div className="fg">
                      <label htmlFor="pub-year">Tahun</label>
                      <select id="pub-year" className="fi" style={{ minWidth: '100px' }}
                        value={filters.f_year} onChange={(e) => applyFilter({ f_year: e.target.value })}>
                        <option value="">Semua</option>
                        {(data?.years || []).map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                    <div className="fg">
                      <label htmlFor="pub-status">Status</label>
                      <select id="pub-status" className="fi" style={{ minWidth: '110px' }}
                        value={filters.f_status} onChange={(e) => applyFilter({ f_status: e.target.value })}>
                        <option value="">Semua</option>
                        <option value="draft">Draft</option>
                        <option value="publish">Publish</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                    {hasTheme && (data?.tabThemes || []).length > 0 && (
                      <div className="fg">
                        <label htmlFor="pub-tema">Tema</label>
                        <select id="pub-tema" className="fi" style={{ minWidth: '140px' }}
                          value={filters.f_tema} onChange={(e) => applyFilter({ f_tema: e.target.value })}>
                          <option value="">Semua Tema</option>
                          {data.tabThemes.map((tm) => <option key={tm} value={tm}>{tm}</option>)}
                        </select>
                      </div>
                    )}
                    <div style={{ marginLeft: 'auto', alignSelf: 'flex-end' }}>
                      <span style={{ fontSize: '12px', color: 'var(--muted)' }} aria-live="polite">
                        {fmtNum(data?.total)} rekod ditemui
                      </span>
                    </div>
                  </div>

                  <FilterChips
                    chips={activeFilters}
                    onRemove={(c) => applyFilter({ [c.key]: '' })}
                    onClear={() => setParams({ tab })}
                  />
                </form>
              </div>
            </div>

            <div className="panel">
              <div className="ph">
                <h2><i className={'ti ' + info.icon}></i> {info.label}</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Halaman {data?.page ?? page}/{data?.pages ?? 1}</span>
                </div>
              </div>

              {chosen.length > 0 && (
                <div className="bulk-bar">
                  <strong>{chosen.length} dipilih</strong>
                  <span className="bulk-sep" aria-hidden="true"></span>
                  <button type="button" className="btn btn-primary btn-sm" disabled={bulkBusy}
                    onClick={() => setConfirmBulk({ action: 'status', value: 'publish', label: 'Terbitkan' })}>
                    <i className="ti ti-cloud-upload"></i> Terbit
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={bulkBusy}
                    onClick={() => setConfirmBulk({ action: 'status', value: 'draft', label: 'Jadikan draf' })}>
                    <i className="ti ti-pencil"></i> Jadikan Draf
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={bulkBusy}
                    onClick={() => setConfirmBulk({ action: 'status', value: 'archived', label: 'Arkibkan' })}>
                    <i className="ti ti-archive"></i> Arkib
                  </button>
                  {isSuper && hasTheme && (meta?.allThemes || []).length > 0 && (
                    <select
                      className="fi bulk-theme" value="" disabled={bulkBusy}
                      aria-label="Tukar tema bagi rekod dipilih"
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v) setConfirmBulk({ action: 'theme', value: v, label: `Tukar tema ke "${v}"` });
                      }}
                    >
                      <option value="">Tukar tema…</option>
                      {meta.allThemes.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  )}
                  <button type="button" className="btn btn-ghost btn-sm" disabled={bulkBusy}
                    onClick={() => downloadCsv(chosen, tab)}>
                    <i className="ti ti-file-spreadsheet"></i> Eksport CSV
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm bulk-cancel" disabled={bulkBusy}
                    onClick={() => setSelected(new Set())}>
                    Batal pilihan
                  </button>
                </div>
              )}

              <div style={{ overflowX: 'auto' }}>
                {data && records.length === 0 ? (
                  <div className="empty">
                    <i className="ti ti-file-off"></i>
                    <p>Tiada rekod ditemui{anyFilter ? ' untuk tapisan ini' : ''}.</p>
                    {!anyFilter && (
                      <button className="btn btn-primary" style={{ marginTop: '14px' }} onClick={() => setModal({ kind: 'add' })}>
                        <i className="ti ti-plus"></i> Tambah Rekod Pertama
                      </button>
                    )}
                  </div>
                ) : (
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th style={{ width: '32px' }}>
                          <input
                            type="checkbox" className="row-tick"
                            checked={allOnPage}
                            ref={(el) => { if (el) el.indeterminate = !allOnPage && someOnPage; }}
                            disabled={selectable.length === 0}
                            onChange={toggleAll}
                            aria-label="Pilih semua rekod di halaman ini"
                          />
                        </th>
                        {showThumb && <th>Cover</th>}
                        <th>ID</th>
                        <th>Tajuk (BM)</th>
                        <th>Tahun</th>
                        {hasTheme && <th>Tema</th>}
                        <th>Kekerapan</th>
                        <th>Status</th>
                        <th>Tarikh Edaran</th>
                        {flags?.HAS_HITS.includes(tab) && <th>Hits</th>}
                        {flags?.HAS_SERIES.includes(tab) && <th>No. Siri</th>}
                        <th>Tags</th>
                        <th style={{ textAlign: 'center' }}>Tindakan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((rec) => {
                        const canManage = isSuper || (hasTheme && (rec.theme ?? '') === managedTheme);
                        const rd = rec.released_date && !String(rec.released_date).startsWith('0000') ? rec.released_date : null;
                        return (
                          <tr key={rec.id_auto} className={selected.has(rec.id_auto) ? 'row-selected' : undefined}>
                            <td>
                              <input
                                type="checkbox" className="row-tick"
                                checked={selected.has(rec.id_auto)}
                                disabled={!canManage}
                                onChange={() => toggleOne(rec.id_auto)}
                                aria-label={`Pilih ${rec.title_ms}`}
                                title={canManage ? undefined : `Hanya rekod bertema "${managedTheme}" boleh diurus oleh akaun Admin.`}
                              />
                            </td>
                            {showThumb && (
                              <td>
                                {isDual ? (
                                  <div className="thumb-dual">
                                    <div style={{ textAlign: 'center' }}>
                                      <Thumb src={rec.thumbnail_ms ? thumbUrl(rec.thumbnail_ms, tab) : null} />
                                      <div className="thumb-dual-label"><span className="lang-tag lang-tag-ms" style={{ fontSize: '8px' }}>BM</span></div>
                                    </div>
                                    <div style={{ textAlign: 'center' }}>
                                      <Thumb src={rec.thumbnail_en ? thumbUrl(rec.thumbnail_en, tab) : null} />
                                      <div className="thumb-dual-label"><span className="lang-tag lang-tag-en" style={{ fontSize: '8px' }}>EN</span></div>
                                    </div>
                                  </div>
                                ) : (
                                  <Thumb src={rec.thumbnails ? thumbUrl(rec.thumbnails, tab) : null} />
                                )}
                              </td>
                            )}
                            <td style={{ color: 'var(--muted)', fontSize: '11px' }}>#{rec.id_auto}</td>
                            <td>
                              <span className="cell-trunc" title={rec.title_ms}>{rec.title_ms}</span>
                              {rec.title_en && (
                                <span style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginTop: '2px', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rec.title_en}</span>
                              )}
                            </td>
                            <td style={{ fontWeight: 600 }}>{rec.year}</td>
                            {hasTheme && (
                              <td>
                                <span className="cell-mono" style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'inline-block' }} title={rec.theme ?? ''}>{rec.theme ?? '—'}</span>
                              </td>
                            )}
                            <td><span className="badge b-gray">{rec.frequency ?? '—'}</span></td>
                            <td><span className={'badge b-' + (rec.status || 'draft')}>{(rec.status || 'draft').charAt(0).toUpperCase() + (rec.status || 'draft').slice(1)}</span></td>
                            <td style={{ fontSize: '12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                              {rd ? (
                                <>
                                  {dmy(rd)}
                                  {rec.quarter && <><br /><span className="badge b-purple" style={{ fontSize: '9px', marginTop: '3px' }}>Q{rec.quarter}</span></>}
                                  {rec.month && <><br /><span className="badge b-amber" style={{ fontSize: '9px', marginTop: '3px' }}>{MONTHS_SHORT[Number(rec.month) - 1] ?? ''}</span></>}
                                </>
                              ) : '—'}
                            </td>
                            {flags?.HAS_HITS.includes(tab) && <td style={{ fontWeight: 700, color: 'var(--accent)' }}>{fmtNum(rec.hits)}</td>}
                            {flags?.HAS_SERIES.includes(tab) && (
                              <td>
                                {rec.series_id ? (
                                  <span className="cell-mono" style={{ fontSize: '10px', maxWidth: '130px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'inline-block' }} title={rec.series_id}>{rec.series_id}</span>
                                ) : <span style={{ color: 'var(--muted)', fontSize: '11px' }}>—</span>}
                              </td>
                            )}
                            <td>
                              <div className="tag-chips">
                                {rec.tags.length === 0 ? <span style={{ fontSize: '11px', color: 'var(--muted)' }}>—</span> : (
                                  <>
                                    {rec.tags.slice(0, 3).map((t) => <span key={t.id_tag} className="tag-chip-sm">{t.tag_name_ms}</span>)}
                                    {rec.tags.length > 3 && <span className="tag-chip-sm">+{rec.tags.length - 3}</span>}
                                  </>
                                )}
                              </div>
                            </td>
                            <td>
                              <div className="row-actions" style={{ justifyContent: 'center' }}>
                                {canManage ? (
                                  <>
                                    <button type="button" className="action-icon edit" title="Edit" onClick={() => setModal({ kind: 'edit', rec })}><i className="ti ti-edit"></i></button>
                                    <button type="button" className="action-icon del" title="Padam" onClick={() => del(rec, refresh)}><i className="ti ti-trash"></i></button>
                                  </>
                                ) : (
                                  <span style={{ fontSize: '11px', color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }} title="Akaun Admin hanya boleh mengurus rekod bertema Penawaran Buruh">
                                    <i className="ti ti-lock"></i> Lihat sahaja
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
              {data && data.pages > 1 && (
                <div className="pb" style={{ borderTop: '1px solid var(--border)' }}>
                  <Pagination
                    page={data.page}
                    pages={data.pages}
                    onPage={(p) => setQuery({ p: String(p) })}
                    info={`Rekod ${(data.page - 1) * data.limit + 1}–${Math.min(data.page * data.limit, data.total)} daripada ${fmtNum(data.total)}`}
                  />
                </div>
              )}
            </div>

            {/* Modals — closing on backdrop click was disabled on purpose in the PHP version */}
            <Modal open={!!confirmBulk} onClose={() => setConfirmBulk(null)} id="modal-bulk">
              {confirmBulk && (
                <>
                  <div className="modal-head">
                    <h3><i className="ti ti-stack-2"></i> Sahkan tindakan pukal</h3>
                  </div>
                  <div className="modal-body">
                    <p>
                      <strong>{confirmBulk.label}</strong> bagi <strong>{chosen.length} rekod</strong> dalam{' '}
                      <strong>{info.label}</strong>?
                    </p>
                    <ul className="bulk-preview">
                      {chosen.slice(0, 6).map((r) => (
                        <li key={r.id_auto}>
                          <span className="bulk-preview-id">#{r.id_auto}</span> {r.title_ms}
                        </li>
                      ))}
                      {chosen.length > 6 && <li className="bulk-preview-more">…dan {chosen.length - 6} rekod lagi</li>}
                    </ul>
                    {confirmBulk.value === 'publish' && (
                      <p className="bulk-warn">
                        <i className="ti ti-alert-triangle"></i> Rekod yang diterbitkan akan kelihatan di laman awam.
                      </p>
                    )}
                  </div>
                  <div className="modal-foot">
                    <button type="button" className="btn btn-ghost" onClick={() => setConfirmBulk(null)} disabled={bulkBusy}>Batal</button>
                    <button
                      type="button" className="btn btn-primary" disabled={bulkBusy}
                      onClick={() => runBulk(confirmBulk.action, confirmBulk.value, refresh)}
                    >
                      <i className="ti ti-check"></i> {bulkBusy ? 'Memproses…' : confirmBulk.label}
                    </button>
                  </div>
                </>
              )}
            </Modal>
            <Modal open={modal?.kind === 'add'} onClose={closeModal} closeOnBackdrop={false} id="modal-tambah">
              {meta && <AddForm meta={meta} isSuper={isSuper} managedTheme={managedTheme} onClose={closeModal} onSaved={saved(refresh)} />}
            </Modal>
            <Modal open={modal?.kind === 'edit'} onClose={closeModal} closeOnBackdrop={false} id="modal-edit">
              {meta && modal?.rec && (
                <EditForm key={modal.rec.id_auto} rec={modal.rec} table={tab} meta={meta} isSuper={isSuper} managedTheme={managedTheme} onClose={closeModal} onSaved={saved(refresh)} />
              )}
            </Modal>
          </>
        );
      }}
    </AdminLayout>
  );
}
