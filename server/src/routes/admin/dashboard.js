import express from 'express';
import { q, one, ident, tableExists, columns } from '../../db.js';
import { ah } from '../../utils/http.js';
import { CATEGORIES, MEDIA_CATEGORIES, MANAGED_THEME, isSuperadmin } from '../../config.js';
import { categoryStats } from './common.js';

const router = express.Router();

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dM = (d) => {
  // PHP date('d M', …)
  const [y, m, day] = String(d).slice(0, 10).split('-');
  return `${day} ${MONTHS_EN[Number(m) - 1]}`;
};

/** Sidebar + topbar info used by every admin page. */
router.get('/summary', ah(async (req, res) => {
  const s = await categoryStats();
  res.json({
    user: req.session.user,
    isSuperadmin: isSuperadmin(req.session.user),
    managedTheme: MANAGED_THEME,
    categories: CATEGORIES,
    mediaCategories: MEDIA_CATEGORIES,
    ...s,
  });
}));

/** get_trend_data.php */
async function trend(mode) {
  const labels = [];
  const values = [];
  if (!(await tableExists('visitor_logs'))) return { labels, values };
  if (mode === 'bulan') {
    const rows = await q(`
      SELECT DATE_FORMAT(visit_date, '%Y-%m') AS ym, DATE_FORMAT(visit_date, '%b %Y') AS label, SUM(visit_count) AS total
        FROM visitor_logs GROUP BY DATE_FORMAT(visit_date, '%Y-%m'), DATE_FORMAT(visit_date, '%b %Y') ORDER BY ym ASC`);
    rows.forEach((r) => { labels.push(r.label); values.push(Number(r.total)); });
  } else if (mode === 'tahun') {
    const rows = await q('SELECT YEAR(visit_date) AS yr, SUM(visit_count) AS total FROM visitor_logs GROUP BY YEAR(visit_date) ORDER BY yr ASC');
    rows.forEach((r) => { labels.push(String(r.yr)); values.push(Number(r.total)); });
  } else {
    const rows = await q(`
      SELECT visit_date, visit_count FROM visitor_logs
       WHERE visit_date >= DATE_SUB(CURDATE(), INTERVAL 29 DAY) ORDER BY visit_date ASC`);
    rows.forEach((r) => { labels.push(dM(r.visit_date)); values.push(Number(r.visit_count)); });
  }
  return { labels, values };
}

router.get('/trend', ah(async (req, res) => {
  res.json(await trend(String(req.query.mode || 'hari')));
}));

/** admin_dashboard.php — everything the page computed before rendering */
router.get('/dashboard', ah(async (_req, res) => {
  const { stats, totalPub, totalMedia } = await categoryStats();

  const totalPenawaran = Number((await one(
    'SELECT COUNT(*) AS total FROM `penerbitan-dosm` WHERE theme = ?', [MANAGED_THEME],
  ))?.total ?? 0);

  const totalHits = Number((await one(`SELECT
      (SELECT COALESCE(SUM(hits),0) FROM \`penerbitan-dosm\`) +
      (SELECT COALESCE(SUM(hits),0) FROM \`infografik\`) AS h`))?.h ?? 0);

  // Visitor trend: this week vs last week
  let thisWeek = 0;
  let lastWeek = 0;
  if (await tableExists('visitor_logs')) {
    thisWeek = Number((await one('SELECT COALESCE(SUM(visit_count),0) AS t FROM visitor_logs WHERE visit_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)'))?.t ?? 0);
    lastWeek = Number((await one('SELECT COALESCE(SUM(visit_count),0) AS t FROM visitor_logs WHERE visit_date BETWEEN DATE_SUB(CURDATE(), INTERVAL 13 DAY) AND DATE_SUB(CURDATE(), INTERVAL 7 DAY)'))?.t ?? 0);
  }
  let trendPct = 0;
  let trendDir = 'flat';
  if (lastWeek > 0) {
    trendPct = Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
    trendDir = trendPct > 0 ? 'up' : trendPct < 0 ? 'down' : 'flat';
  } else if (thisWeek > 0) {
    trendPct = 100;
    trendDir = 'up';
  }

  const topItems = await q(`
    (SELECT title_ms, hits, 'Penerbitan' AS jenis FROM \`penerbitan-dosm\`)
    UNION ALL
    (SELECT title_ms, hits, 'Infografik' AS jenis FROM \`infografik\`)
    ORDER BY hits DESC LIMIT 5`);

  const recent = await q(`
    (SELECT title_ms, 'Penerbitan' AS kat, id_auto FROM \`penerbitan-dosm\` ORDER BY id_auto DESC LIMIT 5)
    UNION ALL
    (SELECT title_ms, 'Infografik' AS kat, id_auto FROM \`infografik\` ORDER BY id_auto DESC LIMIT 5)
    ORDER BY id_auto DESC LIMIT 5`);

  // Status breakdown across publication tables
  const statusBreakdown = { draft: 0, publish: 0, scheduled: 0, archived: 0 };
  for (const table of Object.keys(CATEGORIES)) {
    if (!(await columns(table)).has('status')) continue;
    const rows = await q(`SELECT status, COUNT(*) AS total FROM ${ident(table)} GROUP BY status`);
    rows.forEach((r) => {
      const st = r.status || 'draft';
      statusBreakdown[st] = (statusBreakdown[st] || 0) + Number(r.total);
    });
  }

  let logs = [];
  const logTypeCounts = { TAMBAH: 0, KEMASKINI: 0, PADAM: 0 };
  if (await tableExists('activity_logs')) {
    logs = await q(`SELECT al.*, u.fullname FROM activity_logs al
                      LEFT JOIN users u ON al.user_id = u.id ORDER BY al.id_log DESC LIMIT 8`);
    const rows = await q(`SELECT action_type, COUNT(*) AS total FROM activity_logs
                           WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) GROUP BY action_type`);
    rows.forEach((r) => { if (r.action_type in logTypeCounts) logTypeCounts[r.action_type] = Number(r.total); });
  }

  res.json({
    stats, totalPub, totalMedia,
    totalPenawaran, totalHits,
    visitorTrend: { pct: trendPct, dir: trendDir, thisWeek, lastWeek },
    topItems: topItems.map((r) => ({ ...r, hits: Number(r.hits ?? 0) })),
    recent,
    traffic: await trend('hari'),
    statusBreakdown,
    logs,
    logTypeCounts,
    allCategories: { ...CATEGORIES, ...MEDIA_CATEGORIES },
  });
}));

export default router;
