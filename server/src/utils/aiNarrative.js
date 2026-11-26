// AI-written report narrative for Modul Analisis Data.
//
// The provider is pluggable (AI_PROVIDER in server/.env): "azure" for Azure
// OpenAI, "anthropic" for Claude. The prompt and the evidence handling below
// are shared, so switching provider does not change what is sent.
//
// Only what the user put in the report is sent: title, findings and summary
// tables (capped below). Raw datasets are never sent.
import { HttpError } from './http.js';
import * as azure from './aiProviders/azure.js';
import * as anthropic from './aiProviders/anthropic.js';

const PROVIDERS = { azure, anthropic };
const MAX_EVIDENCE_CHARS = 60_000;

/** The configured provider, or the first one that has credentials. */
export function activeProvider() {
  const want = String(process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (want && PROVIDERS[want]) return PROVIDERS[want];
  if (want) return null; // named but unknown
  return Object.values(PROVIDERS).find((p) => p.isConfigured()) || null;
}

const modelOf = (p) => process.env.AI_MODEL || (typeof p.defaultModel === 'function' ? p.defaultModel() : p.defaultModel);

export function aiStatus() {
  const off = String(process.env.AI_NARRATIVE_ENABLED ?? 'true') === 'false';
  const p = activeProvider();
  if (off || !p || !p.isConfigured()) {
    return { enabled: false, model: null, provider: p?.id ?? null, providerLabel: p?.label ?? null };
  }
  return { enabled: true, model: modelOf(p), provider: p.id, providerLabel: p.label };
}

/** Why the feature is off, in words an admin can act on. */
function disabledReason() {
  if (String(process.env.AI_NARRATIVE_ENABLED ?? 'true') === 'false') {
    return 'Naratif AI dimatikan (AI_NARRATIVE_ENABLED=false dalam server/.env).';
  }
  const want = String(process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (want && !PROVIDERS[want]) {
    return `AI_PROVIDER="${want}" tidak dikenali. Gunakan "azure" atau "anthropic".`;
  }
  const p = activeProvider();
  if (!p) return 'Naratif AI tidak diaktifkan. Tetapkan AI_PROVIDER dan kunci API dalam server/.env.';
  if (typeof p.configProblem === 'function') {
    const problem = p.configProblem();
    if (problem) return problem;
  }
  return `Kunci ${p.label} belum ditetapkan (${p.keyEnv}) dalam server/.env.`;
}

const SYSTEM = `You are a senior statistician at the Department of Statistics Malaysia (DOSM) writing the narrative for an official labour-market analysis report on the MyLabourHub portal.

Write from the evidence the analyst gives you: findings, summary statistics, tabulations and chart data. Every number you mention must come from that evidence, either quoted or simply derived from it (a difference, a percentage change, a share). Do not invent figures, causes, or outside facts. If the evidence is too thin to support a claim, leave the claim out; if something important cannot be concluded, say so briefly.

Style: the neutral, factual register of DOSM publications. Lead with the most important finding. Prefer concrete comparisons (highest/lowest, change over the period, share of total) over generic statements. Use short paragraphs; use a bulleted list only when listing several parallel findings. No headings unless asked, no title, no sign-off, no preamble such as "Here is the narrative". Plain text with "- " for bullets; no other markdown.`;

const STYLE = {
  ringkasan: { ms: 'Tulis ringkasan eksekutif (satu atau dua perenggan pendek).', en: 'Write an executive summary (one or two short paragraphs).' },
  penemuan: { ms: 'Tulis bahagian "Penemuan Utama" yang menghuraikan penemuan penting daripada bukti.', en: 'Write a "Key Findings" section describing the important findings in the evidence.' },
  kesimpulan: { ms: 'Tulis bahagian kesimpulan yang merumuskan implikasi utama berdasarkan bukti sahaja.', en: 'Write a conclusion section summarising the main implications, based only on the evidence.' },
};

function evidenceText(evidence) {
  let out = '';
  for (const [i, e] of evidence.entries()) {
    const label = String(e?.label ?? `Bukti ${i + 1}`).slice(0, 300);
    const text = String(e?.text ?? '').slice(0, 20_000);
    const chunk = `<evidence index="${i + 1}" kind="${String(e?.kind ?? 'text').replace(/[^\w-]/g, '')}" label="${label.replace(/"/g, "'")}">\n${text}\n</evidence>\n`;
    if (out.length + chunk.length > MAX_EVIDENCE_CHARS) break;
    out += chunk;
  }
  return out;
}

export function buildPrompt({ title, language, style, instructions, evidence }) {
  const lang = language === 'en' ? 'en' : 'ms';
  return [
    `Report title: ${title || '(untitled)'}`,
    `Language: ${lang === 'en' ? 'English' : 'Bahasa Melayu (standard Malaysian Malay as used in DOSM publications)'}`,
    `Task: ${(STYLE[style] || STYLE.penemuan)[lang]}`,
    instructions ? `Analyst's additional instructions: ${instructions}` : '',
    '',
    'Evidence from the analysis:',
    evidenceText(evidence),
  ].filter((l) => l !== '').join('\n');
}

export { SYSTEM };

export async function writeNarrative({ title, language, style, instructions, evidence }) {
  if (!aiStatus().enabled) throw new HttpError(503, disabledReason());
  const provider = activeProvider();

  const ev = evidenceText(evidence);
  if (!ev.trim()) throw new HttpError(400, 'Tiada bukti untuk dianalisis. Tambah jadual, carta atau penemuan ke dalam laporan dahulu.');

  const result = await provider.generate({
    system: SYSTEM,
    user: buildPrompt({ title, language, style, instructions, evidence }),
    model: modelOf(provider),
    maxTokens: Number(process.env.AI_MAX_TOKENS) || undefined,
  });
  return { ...result, provider: provider.id, providerLabel: provider.label };
}
