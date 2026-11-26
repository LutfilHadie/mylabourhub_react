// Azure OpenAI backend for the report narrative.
//
// Uses the Azure "v1" API surface, which is OpenAI-compatible: point the
// standard OpenAI SDK at <resource>.openai.azure.com/openai/v1/ and pass the
// deployment name as the model.
import OpenAI from 'openai';
import { HttpError } from '../http.js';

export const id = 'azure';
export const label = 'Azure OpenAI';
export const keyEnv = 'AZURE_OPENAI_API_KEY';

export const apiKey = () => process.env.AZURE_OPENAI_API_KEY || '';
export const endpoint = () => (process.env.AZURE_OPENAI_ENDPOINT || '').trim();
/** On Azure the "model" is the deployment name you created in the portal. */
export const defaultModel = () => process.env.AZURE_OPENAI_DEPLOYMENT || '';
export const isConfigured = () => !!apiKey() && !!endpoint() && !!defaultModel();

export function configProblem() {
  if (!endpoint()) return 'AZURE_OPENAI_ENDPOINT belum ditetapkan dalam server/.env.';
  if (!/\/openai\/v1\/?$/.test(endpoint())) {
    return 'AZURE_OPENAI_ENDPOINT mesti berakhir dengan /openai/v1/ (cth: https://nama-sumber.openai.azure.com/openai/v1/).';
  }
  if (!apiKey()) return 'AZURE_OPENAI_API_KEY belum ditetapkan dalam server/.env.';
  if (!defaultModel()) return 'AZURE_OPENAI_DEPLOYMENT belum ditetapkan dalam server/.env (nama deployment, bukan nama model).';
  return null;
}

let client = null;
let clientKey = '';
export function getClient() {
  const sig = `${endpoint()}|${apiKey()}`;
  if (!client || clientKey !== sig) {
    client = new OpenAI({ baseURL: endpoint(), apiKey: apiKey(), maxRetries: 2, timeout: 120_000 });
    clientKey = sig;
  }
  return client;
}

export function toHttpError(err) {
  const dep = defaultModel();
  if (err instanceof OpenAI.AuthenticationError) {
    return new HttpError(502, 'Kunci API Azure OpenAI tidak sah atau telah diputar. Semak AZURE_OPENAI_API_KEY dalam server/.env.');
  }
  if (err instanceof OpenAI.PermissionDeniedError) {
    return new HttpError(502, 'Akses ditolak oleh Azure OpenAI. Semak kebenaran kunci dan deployment tersebut.');
  }
  if (err instanceof OpenAI.NotFoundError) {
    return new HttpError(502, `Deployment "${dep}" tidak dijumpai pada sumber Azure tersebut. Semak AZURE_OPENAI_DEPLOYMENT (nama deployment di portal Azure, bukan nama model).`);
  }
  if (err instanceof OpenAI.RateLimitError) {
    return new HttpError(429, 'Had kadar Azure OpenAI dicapai. Cuba lagi sebentar lagi atau tingkatkan kuota deployment.');
  }
  if (err instanceof OpenAI.BadRequestError) {
    const code = err.error?.code || err.code || '';
    if (/content_filter|ResponsibleAI/i.test(`${code} ${err.message}`)) {
      return new HttpError(422, 'Penapis kandungan Azure menyekat permintaan ini. Sila tulis naratif secara manual.');
    }
    return new HttpError(502, `Permintaan ditolak oleh Azure OpenAI: ${err.message}`);
  }
  if (err instanceof OpenAI.APIConnectionError) {
    return new HttpError(502, 'Tidak dapat menghubungi Azure OpenAI. Semak sambungan rangkaian pelayan dan AZURE_OPENAI_ENDPOINT.');
  }
  if (err instanceof OpenAI.APIError) {
    return new HttpError(502, `Ralat Azure OpenAI (${err.status ?? '—'}): ${err.message}`);
  }
  return null;
}

/**
 * @param {{ system: string, user: string, model?: string, maxTokens?: number }} opts
 * @returns {Promise<{ text: string, model: string, truncated: boolean, usage: {input:number, output:number} }>}
 */
export async function generate({ system, user, model, maxTokens = 8000 }) {
  const problem = configProblem();
  if (problem) throw new HttpError(503, problem);
  const deployment = model || defaultModel();

  let res;
  try {
    res = await getClient().chat.completions.create({
      model: deployment,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      // Newer deployments require max_completion_tokens rather than max_tokens.
      max_completion_tokens: maxTokens,
    });
  } catch (err) {
    throw toHttpError(err) || err;
  }

  const choice = res.choices?.[0];
  if (choice?.finish_reason === 'content_filter') {
    throw new HttpError(422, 'Penapis kandungan Azure menyekat jawapan ini. Sila tulis naratif secara manual.');
  }
  const text = (choice?.message?.content || '').trim();
  if (!text) {
    // A reasoning deployment can spend the whole budget on hidden reasoning.
    if (choice?.finish_reason === 'length') {
      throw new HttpError(502, 'Azure OpenAI kehabisan had token sebelum menghasilkan teks. Tingkatkan AI_MAX_TOKENS dalam server/.env.');
    }
    throw new HttpError(502, 'Azure OpenAI tidak memulangkan sebarang teks.');
  }

  return {
    text,
    model: res.model || deployment,
    truncated: choice?.finish_reason === 'length',
    usage: { input: res.usage?.prompt_tokens ?? 0, output: res.usage?.completion_tokens ?? 0 },
  };
}

/** Deployments/models the key can see (used by `npm run ai-check`). */
export async function listModels() {
  const out = [];
  for await (const m of getClient().models.list()) out.push({ name: m.id, displayName: '', description: '' });
  return out;
}
