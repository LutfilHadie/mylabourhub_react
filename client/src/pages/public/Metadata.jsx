import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import { ALL_METADATA } from '../../data/metadata.js';
import css from './Metadata.css?inline';

// Converted from metadata.html — loaded inside the Eksplorasi iframe (/metadata?tema=…)
const LIMIT = 10;

export default function Metadata() {
  usePageStyles(css, 'Metadata');
  useDocumentTitle('Metadata - MyLabourHub');
  const [params] = useSearchParams();
  const tema = params.get('tema') || 'penawaran';
  const data = useMemo(() => ALL_METADATA[tema] || [], [tema]);
  const [shown, setShown] = useState(LIMIT);

  // The PHP version's button had no handler; it now downloads the table as CSV.
  const downloadCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['ID', 'NAMA DI DATASET', 'JENIS DATA', 'KETERANGAN DATA'], ...data.map((d) => [d.id, d.name, d.type, d.description])];
    const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `metadata-${tema}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <button className="download-csv" onClick={downloadCsv}>DOWNLOAD CSV</button>
      <div className="table-container">
        <table className="metadata-table">
          <thead>
            <tr>
              <th style={{ width: '120px' }}>ID</th>
              <th>NAMA DI DATASET</th>
              <th style={{ width: '100px' }}>JENIS DATA</th>
              <th>KETERANGAN DATA</th>
            </tr>
          </thead>
          <tbody id="metadata-body">
            {data.slice(0, shown).map((item, i) => (
              <tr key={i}>
                <td><span className="badge-id">{item.id}</span></td>
                <td><strong>{item.name}</strong></td>
                <td>{item.type}</td>
                <td>{item.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="see-more-container">
        <button
          id="see-more-btn"
          className="see-more-btn"
          style={{ display: shown < data.length ? 'inline-block' : 'none' }}
          onClick={() => setShown((s) => s + LIMIT)}
        >
          LIHAT LAGI
        </button>
      </div>
    </>
  );
}
