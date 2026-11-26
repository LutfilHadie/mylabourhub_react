import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import AdminLayout from '../../components/admin/AdminLayout.jsx';
import ChartCanvas from '../../components/admin/ChartCanvas.jsx';
import { dmy, fmtNum, hm } from '../../components/admin/ui.jsx';
import css from './AdminDashboard.css?inline';

// Converted from admin/admin_dashboard.php

function CountUp({ value, style }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min((now - start) / 900, 1);
      setShown(Math.round((1 - Math.pow(1 - p, 3)) * value));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <div className="metric-num" style={style} data-count={value}>{shown.toLocaleString('en-US')}</div>;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'pagi';
  if (h < 15) return 'tengah hari';
  if (h < 19) return 'petang';
  return 'malam';
}

const legendBottom = { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 }, padding: 10, color: '#64748b' } };

export default function AdminDashboard() {
  usePageStyles(css, 'AdminDashboard');
  useDocumentTitle('Dashboard — MyLabourHub Admin');
  const [d, setD] = useState(null);
  const [trendMode, setTrendMode] = useState('hari');
  const [traffic, setTraffic] = useState({ labels: [], values: [] });
  const trafficChart = useRef(null);

  useEffect(() => {
    api.get('/admin/dashboard').then((res) => { setD(res); setTraffic(res.traffic); }).catch(() => setD(false));
  }, []);

  const switchTrend = async (mode) => {
    setTrendMode(mode);
    try {
      setTraffic(await api.get('/admin/trend', { mode }));
    } catch (e) {
      console.warn('Chart update gagal:', e);
    }
  };

  return (
    <AdminLayout
      title="Dashboard Pentadbiran"
      active="dashboard"
      showRolePill
      actions={({ isSuper, managedUrl }) => (isSuper ? (
        <Link to="/admin/penerbitan?tambah=1" className="btn btn-primary"><i className="ti ti-plus"></i> Tambah Rekod</Link>
      ) : (
        <Link to={managedUrl + '&tambah=1'} className="btn btn-primary"><i className="ti ti-briefcase"></i> Tambah Penawaran Buruh</Link>
      ))}
    >
      {({ isSuper, managedTheme, managedUrl, summary }) => {
        const name = summary?.user?.name || 'Admin';
        if (d === null) return <div className="empty"><p>Memuatkan…</p></div>;
        if (d === false) return <div className="empty"><p>Gagal memuatkan data dashboard.</p></div>;
        const allCats = d.allCategories;
        const catEntries = Object.entries(summary?.categories || {});
        const mediaEntries = Object.entries(summary?.mediaCategories || {});
        const maxHit = Math.max(1, d.topItems[0]?.hits ?? 1);
        const vt = d.visitorTrend;

        return (
          <>
            <div className="page-header">
              <div>
                <h1>Selamat {greeting()}, {name} 👋</h1>
                <p>Ringkasan sistem MyLabourHub setakat hari ini.</p>
              </div>
            </div>

            {isSuper ? (
              <div className="access-banner access-full">
                <i className="ti ti-shield-check"></i>
                <div className="access-banner-body">
                  <strong>Akses Penuh — Superadmin</strong>
                  <p>Anda boleh menambah, mengemaskini dan memadam rekod di semua kategori penerbitan dan media.</p>
                </div>
              </div>
            ) : (
              <div className="access-banner access-limited">
                <i className="ti ti-shield-lock"></i>
                <div className="access-banner-body">
                  <strong>Akses Terhad — Admin</strong>
                  <p>Anda boleh melihat semua kad statistik, visualisasi dan log audit di bawah. Walau bagaimanapun, anda hanya dibenarkan <strong>menambah, mengemaskini atau memadam</strong> rekod bertema <strong>"{managedTheme}"</strong>.</p>
                </div>
                <Link to={managedUrl} className="btn btn-primary"><i className="ti ti-briefcase"></i> Urus Penawaran Buruh</Link>
              </div>
            )}

            {/* METRIC CARDS */}
            <div className="metric-grid">
              <div className="metric-card card-dark">
                <div className="metric-top">
                  <div className="metric-ic" style={{ background: 'rgba(255,255,255,0.1)', color: 'white' }}><i className="ti ti-eye"></i></div>
                  <span className="small-badge" style={{ background: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.7)' }}>Keseluruhan</span>
                </div>
                <div>
                  <CountUp value={d.totalHits} />
                  <div className="metric-lbl">Jumlah Paparan Kandungan</div>
                  {vt.dir === 'flat' ? (
                    <div className="trend-badge trend-flat"><i className="ti ti-minus"></i> Tiada perubahan minggu ini</div>
                  ) : (
                    <div className={'trend-badge trend-' + vt.dir}>
                      <i className={'ti ti-trending-' + vt.dir}></i> {(vt.pct > 0 ? '+' : '') + vt.pct}% berbanding minggu lepas
                    </div>
                  )}
                </div>
              </div>

              <Link to="/admin/penerbitan" className="metric-card">
                <div className="metric-top">
                  <div className="metric-ic" style={{ background: '#E6F1FB', color: '#185FA5' }}><i className="ti ti-books"></i></div>
                  <span className="small-badge b-blue">Penerbitan</span>
                </div>
                <div>
                  <CountUp value={d.totalPub} style={{ color: '#185FA5' }} />
                  <div className="metric-lbl">Jumlah Rekod Penerbitan</div>
                  {!isSuper && <span className="lock-badge"><i className="ti ti-eye"></i> Lihat sahaja</span>}
                </div>
              </Link>

              <Link to="/admin/media" className="metric-card">
                <div className="metric-top">
                  <div className="metric-ic" style={{ background: '#FCEBEB', color: '#A32D2D' }}><i className="ti ti-speakerphone"></i></div>
                  <span className="small-badge b-red">Media</span>
                </div>
                <div>
                  <CountUp value={d.totalMedia} style={{ color: '#A32D2D' }} />
                  <div className="metric-lbl">Liputan &amp; Kenyataan Media</div>
                  {!isSuper && <span className="lock-badge"><i className="ti ti-eye"></i> Lihat sahaja</span>}
                </div>
              </Link>

              <Link to={managedUrl} className="metric-card card-featured">
                <div className="metric-top">
                  <div className="metric-ic" style={{ background: '#E1F5EE', color: '#0F6E56' }}><i className="ti ti-briefcase"></i></div>
                  <span className="small-badge" style={{ background: '#E1F5EE', color: '#0F6E56' }}>Tema Utama</span>
                </div>
                <div>
                  <CountUp value={d.totalPenawaran} style={{ color: '#0F6E56' }} />
                  <div className="metric-lbl">Penawaran Buruh</div>
                  <span className="manage-badge"><i className="ti ti-edit"></i> Boleh diurus</span>
                </div>
              </Link>

              {catEntries.map(([table, info]) => (
                <Link key={table} to={`/admin/penerbitan?tab=${encodeURIComponent(table)}`} className="metric-card">
                  <div className="metric-top">
                    <div className="metric-ic" style={{ background: info.bg, color: info.color }}><i className={'ti ' + info.icon}></i></div>
                  </div>
                  <div>
                    <CountUp value={d.stats[table] ?? 0} style={{ color: info.color }} />
                    <div className="metric-lbl">{info.label}</div>
                    {!isSuper && <span className="lock-badge"><i className="ti ti-eye"></i> Lihat sahaja</span>}
                  </div>
                </Link>
              ))}
              {mediaEntries.map(([table, info]) => (
                <Link key={table} to={`/admin/media?tab=${table === 'liputan_media' ? 'liputan' : 'kenyataan'}`} className="metric-card">
                  <div className="metric-top">
                    <div className="metric-ic" style={{ background: info.bg, color: info.color }}><i className={'ti ' + info.icon}></i></div>
                  </div>
                  <div>
                    <CountUp value={d.stats[table] ?? 0} style={{ color: info.color }} />
                    <div className="metric-lbl">{info.label}</div>
                    {!isSuper && <span className="lock-badge"><i className="ti ti-eye"></i> Lihat sahaja</span>}
                  </div>
                </Link>
              ))}
            </div>

            {/* CHARTS */}
            <div className="two-col">
              <div className="panel">
                <div className="ph">
                  <h2><span className="live-dot"></span> Tren Pelawat</h2>
                  <div className="tab-grp">
                    {[['hari', '30 Hari'], ['bulan', 'Semua Bulan'], ['tahun', 'Tahunan']].map(([m, l]) => (
                      <button key={m} className={'tab-btn' + (trendMode === m ? ' active' : '')} onClick={() => switchTrend(m)}>{l}</button>
                    ))}
                  </div>
                </div>
                <div className="pb">
                  <div className="chart-wrap">
                    <ChartCanvas
                      id="trafficChart"
                      chartRef={trafficChart}
                      config={{
                        type: 'line',
                        data: {
                          labels: traffic.labels,
                          datasets: [{
                            label: 'Pelawat', data: traffic.values, borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.07)',
                            borderWidth: 2, fill: true, tension: 0.4, pointBackgroundColor: '#3b82f6', pointRadius: 3, pointHoverRadius: 5,
                          }],
                        },
                        options: {
                          responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
                          scales: {
                            y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { precision: 0, font: { size: 11 }, color: '#94a3b8' } },
                            x: { grid: { display: false }, ticks: { font: { size: 11 }, color: '#94a3b8', maxTicksLimit: 12, maxRotation: 45, minRotation: 0 } },
                          },
                        },
                      }}
                    />
                  </div>
                </div>
              </div>
              <div className="panel">
                <div className="ph"><h2><i className="ti ti-chart-donut"></i> Pecahan Data</h2></div>
                <div className="pb">
                  <div className="chart-wrap">
                    <ChartCanvas
                      id="pieChart"
                      config={{
                        type: 'doughnut',
                        data: {
                          labels: Object.values(allCats).map((c) => c.label),
                          datasets: [{ data: Object.keys(allCats).map((k) => d.stats[k] ?? 0), backgroundColor: Object.values(allCats).map((c) => c.color), borderWidth: 2, borderColor: '#fff' }],
                        },
                        options: { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: legendBottom } },
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="three-col">
              <div className="panel">
                <div className="ph"><h2><i className="ti ti-list-check"></i> Status Penerbitan</h2></div>
                <div className="pb">
                  <div className="chart-wrap">
                    <ChartCanvas
                      id="statusChart"
                      config={{
                        type: 'bar',
                        data: {
                          labels: ['Draf', 'Diterbitkan', 'Dijadualkan', 'Diarkibkan'],
                          datasets: [{
                            data: [d.statusBreakdown.draft, d.statusBreakdown.publish, d.statusBreakdown.scheduled, d.statusBreakdown.archived],
                            backgroundColor: ['#94a3b8', '#22c55e', '#f59e0b', '#ef4444'], borderRadius: 6, maxBarThickness: 46,
                          }],
                        },
                        options: {
                          responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
                          scales: {
                            y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { precision: 0, font: { size: 11 }, color: '#94a3b8' } },
                            x: { grid: { display: false }, ticks: { font: { size: 11 }, color: '#64748b' } },
                          },
                        },
                      }}
                    />
                  </div>
                </div>
              </div>
              <div className="panel">
                <div className="ph"><h2><i className="ti ti-activity"></i> Aktiviti Log (30 Hari)</h2></div>
                <div className="pb">
                  <div className="chart-wrap">
                    <ChartCanvas
                      id="logActivityChart"
                      config={{
                        type: 'doughnut',
                        data: {
                          labels: ['Tambah', 'Kemaskini', 'Padam'],
                          datasets: [{ data: [d.logTypeCounts.TAMBAH, d.logTypeCounts.KEMASKINI, d.logTypeCounts.PADAM], backgroundColor: ['#0F6E56', '#185FA5', '#A32D2D'], borderWidth: 2, borderColor: '#fff' }],
                        },
                        options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: legendBottom } },
                      }}
                    />
                  </div>
                </div>
              </div>
              <div className="panel">
                <div className="ph"><h2><i className="ti ti-briefcase"></i> Penawaran Buruh</h2></div>
                <div className="pb">
                  <div className="chart-wrap">
                    <ChartCanvas
                      id="pbChart"
                      config={{
                        type: 'doughnut',
                        data: {
                          labels: ['Penawaran Buruh', 'Tema Lain'],
                          datasets: [{ data: [d.totalPenawaran, Math.max(0, (d.stats['penerbitan-dosm'] ?? 0) - d.totalPenawaran)], backgroundColor: ['#0F6E56', '#E2E8F0'], borderWidth: 2, borderColor: '#fff' }],
                        },
                        options: { responsive: true, maintainAspectRatio: false, cutout: '70%', plugins: { legend: legendBottom } },
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* TOP 5 + RECENT */}
            <div className="two-col-equal">
              <div className="panel">
                <div className="ph"><h2><i className="ti ti-flame"></i> 5 Kandungan Terpopular</h2></div>
                <div style={{ padding: 0 }}>
                  {d.topItems.length === 0 ? (
                    <div className="empty"><i className="ti ti-flame-off"></i><p>Tiada data hits lagi.</p></div>
                  ) : (
                    <table className="tbl">
                      <thead><tr><th>#</th><th>Tajuk</th><th>Jenis</th><th>Klik</th></tr></thead>
                      <tbody>
                        {d.topItems.map((item, i) => (
                          <tr key={i}>
                            <td><span className={'rk ' + (i < 3 ? `rk-${i + 1}` : '')}>{i + 1}</span></td>
                            <td><span className="cell-truncate" style={{ display: 'block' }} title={item.title_ms}>{item.title_ms}</span></td>
                            <td><span className="badge b-blue">{item.jenis}</span></td>
                            <td>
                              <div className="hbar-wrap">
                                <div className="hbar"><div className="hbar-fill" style={{ width: `${Math.round((item.hits / maxHit) * 100)}%` }}></div></div>
                                <span className="hnum">{fmtNum(item.hits)}</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
              <div className="panel">
                <div className="ph">
                  <h2><i className="ti ti-clock"></i> Muat Naik Terkini</h2>
                  <Link to="/admin/penerbitan" className="btn btn-ghost" style={{ padding: '5px 10px', fontSize: '12px' }}>Lihat semua</Link>
                </div>
                <div style={{ padding: 0 }}>
                  {d.recent.length === 0 ? (
                    <div className="empty"><i className="ti ti-file-off"></i><p>Tiada rekod terkini.</p></div>
                  ) : (
                    <table className="tbl">
                      <thead><tr><th>Tajuk Fail</th><th>Kategori</th></tr></thead>
                      <tbody>
                        {d.recent.map((up, i) => (
                          <tr key={i}>
                            <td><span className="cell-truncate" style={{ display: 'block' }} title={up.title_ms}>{up.title_ms}</span></td>
                            <td><span className="badge b-green">{up.kat}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>

            {/* AUDIT LOG */}
            <div className="panel">
              <div className="ph">
                <h2><i className="ti ti-shield-check"></i> Log Jejak Audit Terkini</h2>
                <Link to="/admin/log" className="btn btn-ghost" style={{ padding: '5px 10px', fontSize: '12px' }}>Semua log &rarr;</Link>
              </div>
              <div style={{ padding: 0, overflowX: 'auto' }}>
                {d.logs.length === 0 ? (
                  <div className="empty"><i className="ti ti-clipboard-off"></i><p>Tiada log direkodkan lagi.</p></div>
                ) : (
                  <table className="tbl">
                    <thead>
                      <tr><th>Tarikh &amp; Masa</th><th>Pentadbir</th><th>Tindakan</th><th>Modul</th><th>Butiran</th><th style={{ textAlign: 'right' }}>ID</th></tr>
                    </thead>
                    <tbody>
                      {d.logs.map((log) => {
                        const bc = log.action_type === 'KEMASKINI' ? 'log-kemaskini' : log.action_type === 'PADAM' ? 'log-padam' : 'log-tambah';
                        return (
                          <tr key={log.id_log}>
                            <td style={{ whiteSpace: 'nowrap', color: 'var(--muted)', fontSize: '12px' }}>{dmy(log.created_at)}, {hm(log.created_at)}</td>
                            <td><strong>{log.fullname ?? `Admin #${log.user_id}`}</strong></td>
                            <td><span className={'badge ' + bc}>{log.action_type}</span></td>
                            <td><span className="cell-mono">{allCats[log.table_name]?.label ?? log.table_name}</span></td>
                            <td><span className="cell-truncate" style={{ display: 'block', color: 'var(--muted)', fontSize: '12px' }} title={log.details}>{log.details}</span></td>
                            <td style={{ textAlign: 'right', fontSize: '11px', color: 'var(--muted)' }}>#{log.record_id}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        );
      }}
    </AdminLayout>
  );
}
