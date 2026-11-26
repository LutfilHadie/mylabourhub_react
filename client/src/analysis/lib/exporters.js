// Downloads: CSV, Excel, chart PNG and Word (.docx) reports.
import { fmt } from './findings.js';

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const safeName = (s) => String(s || 'eksport').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 80) || 'eksport';

export function downloadCsv(data, name) {
  const esc = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const text = [data.columns.map((c) => esc(c.name)).join(','), ...data.rows.map((r) => r.map(esc).join(','))].join('\r\n');
  saveBlob(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), `${safeName(name)}.csv`);
}

export async function downloadXlsx(data, name) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MyLabourHub — Modul Analisis Data';
  const ws = wb.addWorksheet(safeName(name).slice(0, 31) || 'Data');
  ws.addRow(data.columns.map((c) => c.name));
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2540' } };
  for (const r of data.rows) ws.addRow(r);
  data.columns.forEach((c, i) => { ws.getColumn(i + 1).width = Math.min(40, Math.max(10, String(c.name).length + 2)); });
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  saveBlob(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${safeName(name)}.xlsx`);
}

/** Render an ECharts option off-screen and return a PNG data URL. */
export async function optionToPng(option, { width = 900, height = 480 } = {}) {
  const echarts = await import('echarts');
  const div = document.createElement('div');
  div.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:${height}px;`;
  document.body.appendChild(div);
  const chart = echarts.init(div, null, { renderer: 'canvas', width, height });
  try {
    chart.setOption({ ...option, animation: false });
    return chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' });
  } finally {
    chart.dispose(); div.remove();
  }
}

export function downloadDataUrl(dataUrl, name) {
  const a = document.createElement('a');
  a.href = dataUrl; a.download = `${safeName(name)}.png`;
  document.body.appendChild(a); a.click(); a.remove();
}

const dataUrlBytes = (u) => Uint8Array.from(atob(u.split(',')[1]), (c) => c.charCodeAt(0));
function imgSize(src) {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => resolve({ w: 900, h: 480 });
    im.src = src;
  });
}

/** Build a Word document from report blocks. */
export async function reportToDocx(report, { author } = {}) {
  const d = await import('docx');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ImageRun, AlignmentType, ShadingType, Footer, PageNumber, BorderStyle } = d;
  const children = [];
  const navy = '0B2540';
  children.push(new Paragraph({ children: [new TextRun({ text: 'JABATAN PERANGKAAN MALAYSIA · MyLabourHub', size: 18, color: '64748B', bold: true })] }));
  children.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: report.title || 'Laporan Analisis', color: navy, bold: true })] }));
  children.push(new Paragraph({ children: [new TextRun({ text: `${author ? author + ' · ' : ''}${new Date().toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' })}`, size: 18, color: '64748B' })], spacing: { after: 240 } }));
  if (report.summary) children.push(new Paragraph({ children: [new TextRun({ text: report.summary, italics: true })], spacing: { after: 240 } }));

  const textParas = (text) => String(text || '').split(/\n+/).filter((l) => l.trim()).map((l) => (/^\s*[-•]\s+/.test(l)
    ? new Paragraph({ bullet: { level: 0 }, children: [new TextRun(l.replace(/^\s*[-•]\s+/, ''))] })
    : new Paragraph({ children: [new TextRun(l)], spacing: { after: 120 } })));
  const caption = (t) => new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: t, size: 18, italics: true, color: '64748B' })], spacing: { after: 240 } });
  const image = async (src, title) => {
    const { w, h } = await imgSize(src);
    const width = 600; const height = Math.round((h / w) * width);
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: dataUrlBytes(src), transformation: { width, height } })] }));
    if (title) children.push(caption(title));
  };

  let fig = 0; let tab = 0;
  for (const b of report.blocks || []) {
    if (b.type === 'heading') children.push(new Paragraph({ heading: b.level === 3 ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_2, children: [new TextRun({ text: b.text || '', color: navy })], spacing: { before: 240, after: 120 } }));
    else if (b.type === 'text' || b.type === 'ai') children.push(...textParas(b.text));
    else if (b.type === 'findings') {
      if (b.title) children.push(new Paragraph({ children: [new TextRun({ text: b.title, bold: true })], spacing: { before: 120, after: 80 } }));
      for (const it of b.items || []) children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun(it)] }));
    } else if (b.type === 'chart' && b.option) {
      fig++;
      await image(await optionToPng(b.option), `Rajah ${fig}: ${b.title || ''}${b.caption ? ' — ' + b.caption : ''}`);
    } else if (b.type === 'image' && b.src) {
      fig++;
      await image(b.src, `Rajah ${fig}: ${b.title || ''}`);
    } else if (b.type === 'table' && b.columns) {
      tab++;
      children.push(new Paragraph({ children: [new TextRun({ text: `Jadual ${tab}: ${b.title || ''}`, bold: true, size: 20 })], spacing: { before: 160, after: 80 } }));
      const rows = (b.rows || []).slice(0, 200);
      const border = { style: BorderStyle.SINGLE, size: 2, color: 'D0D7E2' };
      const borders = { top: border, bottom: border, left: border, right: border };
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ tableHeader: true, children: b.columns.map((c) => new TableCell({ borders, shading: { type: ShadingType.CLEAR, color: 'auto', fill: navy }, children: [new Paragraph({ children: [new TextRun({ text: String(c.name), bold: true, color: 'FFFFFF', size: 18 })] })] })) }),
          ...rows.map((r) => new TableRow({ children: r.map((v, i) => new TableCell({ borders, children: [new Paragraph({ alignment: typeof v === 'number' ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text: typeof v === 'number' ? fmt(v) : String(v ?? ''), size: 18, bold: r[0] === 'Jumlah' && i >= 0 })] })] })) })),
        ],
      }));
      if ((b.rows || []).length > 200) children.push(caption(`(${b.rows.length - 200} baris lagi tidak dipaparkan)`));
      if (b.caption) children.push(caption(b.caption));
      else children.push(new Paragraph({ children: [] }));
    } else if (b.type === 'code') {
      children.push(new Paragraph({ children: [new TextRun({ text: `Kod ${String(b.language || '').toUpperCase()}`, bold: true, size: 18 })] }));
      for (const l of String(b.code || '').split('\n')) children.push(new Paragraph({ children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 16 })] }));
    }
  }

  const doc = new Document({
    creator: author || 'MyLabourHub',
    title: report.title,
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [{
      properties: {},
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['MyLabourHub · Halaman ', PageNumber.CURRENT], size: 16, color: '94A3B8' })] })] }) },
      children,
    }],
  });
  saveBlob(await Packer.toBlob(doc), `${safeName(report.title)}.docx`);
}
