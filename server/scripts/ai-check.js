/**
 * Check the AI narrative setup without opening the admin panel.
 *
 *   npm run ai-check            # config + a short live test generation
 *   npm run ai-check -- --list  # also list the models/deployments the key can see
 *
 * Prints no secrets.
 */
import 'dotenv/config';
import { activeProvider, aiStatus, writeNarrative } from '../src/utils/aiNarrative.js';

const ok = (s) => `  ✓ ${s}`;
const bad = (s) => `  ✗ ${s}`;

const status = aiStatus();
const provider = activeProvider();

console.log('\nModul Analisis Data — semakan naratif AI\n');
console.log(`  Provider : ${provider ? `${provider.label} (${provider.id})` : '(tiada / tidak dikenali)'}`);
console.log(`  Model    : ${status.model || '(tidak ditetapkan)'}`);
console.log(`  Status   : ${status.enabled ? 'AKTIF' : 'TIDAK AKTIF'}\n`);

if (provider?.id === 'azure') {
  const ep = process.env.AZURE_OPENAI_ENDPOINT || '';
  console.log(ep ? ok(`Endpoint: ${ep}`) : bad('AZURE_OPENAI_ENDPOINT belum ditetapkan'));
  console.log(process.env.AZURE_OPENAI_DEPLOYMENT ? ok(`Deployment: ${process.env.AZURE_OPENAI_DEPLOYMENT}`) : bad('AZURE_OPENAI_DEPLOYMENT belum ditetapkan'));
  console.log(process.env.AZURE_OPENAI_API_KEY ? ok(`Kunci API: ada (${process.env.AZURE_OPENAI_API_KEY.length} aksara)`) : bad('AZURE_OPENAI_API_KEY belum ditetapkan'));
} else if (provider) {
  console.log(provider.isConfigured() ? ok(`Kunci ${provider.keyEnv}: ada`) : bad(`Kunci ${provider.keyEnv} belum ditetapkan`));
}
console.log('');

if (!status.enabled) {
  try { await writeNarrative({ title: 'x', evidence: [{ kind: 'findings', text: '- a' }] }); } catch (e) { console.log(bad(e.message)); }
  console.log('\nBetulkan server/.env kemudian jalankan semula.\n');
  process.exit(1);
}

if (process.argv.includes('--list')) {
  try {
    const models = await provider.listModels();
    console.log(`  Model/deployment yang boleh dilihat oleh kunci ini (${models.length}):`);
    for (const m of models) console.log(`    - ${m.name}${m.displayName ? `  (${m.displayName})` : ''}`);
  } catch (e) {
    console.log(bad(`Tidak dapat menyenaraikan model: ${e.message}`));
  }
  console.log('');
}

console.log('  Menjana naratif ujian…');
const t0 = Date.now();
try {
  const r = await writeNarrative({
    title: 'Ujian Sambungan',
    language: 'ms',
    style: 'penemuan',
    instructions: 'Satu ayat sahaja.',
    evidence: [{
      kind: 'table',
      label: 'Tenaga buruh mengikut negeri',
      text: 'negeri | tenaga_buruh\nSelangor | 7300.7\nJohor | 4100\nSabah | 3240',
    }],
  });
  console.log(ok(`Berjaya dalam ${((Date.now() - t0) / 1000).toFixed(1)}s — model ${r.model}`));
  console.log(`     token: ${r.usage.input} masuk / ${r.usage.output} keluar\n`);
  console.log('  Naratif:');
  console.log(r.text.split('\n').map((l) => '    ' + l).join('\n'));
  console.log('\n  Naratif AI sedia digunakan dalam halaman Laporan.\n');
} catch (e) {
  console.log(bad(`Gagal: ${e.message}`));
  console.log('');
  process.exit(1);
}
