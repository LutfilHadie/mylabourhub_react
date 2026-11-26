// Anthropic (Claude) backend for the report narrative.
// Note: a claude.ai Pro/Max subscription does NOT include API access — the key
// comes from console.anthropic.com and is billed separately.
import Anthropic from '@anthropic-ai/sdk';
import { HttpError } from '../http.js';

export const id = 'anthropic';
export const label = 'Anthropic Claude';
export const keyEnv = 'ANTHROPIC_API_KEY';
export const defaultModel = 'claude-opus-5-5';

export const apiKey = () => process.env.ANTHROPIC_API_KEY || '';
export const isConfigured = () => !!apiKey();

let client = null;
export function getClient() {
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  return client;
}

export function toHttpError(err) {
  if (err instanceof Anthropic.AuthenticationError) return new HttpError(502, 'Kunci API Anthropic tidak sah. Semak ANTHROPIC_API_KEY dalam server/.env.');
  if (err instanceof Anthropic.RateLimitError) return new HttpError(429, 'Had penggunaan AI dicapai. Cuba lagi sebentar lagi.');
  if (err instanceof Anthropic.NotFoundError) return new HttpError(502, `Model "${process.env.AI_MODEL || defaultModel}" tidak dijumpai. Semak AI_MODEL dalam server/.env.`);
  if (err instanceof Anthropic.APIConnectionError) return new HttpError(502, 'Tidak dapat menghubungi perkhidmatan AI. Semak sambungan rangkaian pelayan.');
  if (err instanceof Anthropic.APIError) return new HttpError(502, `Ralat perkhidmatan AI (${err.status ?? '—'}): ${err.message}`);
  return null;
}

export async function generate({ system, user, model, maxTokens = 16000 }) {
  const used = model || defaultModel;
  let res;
  try {
    res = await getClient().beta.messages.create({
      model: used,
      max_tokens: maxTokens,
      output_config: { effort: 'medium' },
      // If the model declines, the API retries on a fallback model in the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: [{ role: 'user', content: user }],
    });
  } catch (err) {
    throw toHttpError(err) || err;
  }

  if (res.stop_reason === 'refusal') {
    throw new HttpError(422, 'Perkhidmatan AI tidak dapat menjana naratif untuk kandungan ini. Sila tulis secara manual.');
  }
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  if (!text) throw new HttpError(502, 'Perkhidmatan AI tidak memulangkan sebarang teks.');

  return {
    text,
    model: res.model || used,
    truncated: res.stop_reason === 'max_tokens',
    usage: { input: res.usage?.input_tokens ?? 0, output: res.usage?.output_tokens ?? 0 },
  };
}

export async function listModels() {
  const out = [];
  for await (const m of getClient().models.list()) out.push({ name: m.id, displayName: m.display_name || '', description: '' });
  return out;
}
