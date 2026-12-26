import fs from 'node:fs/promises';
import path from 'node:path';

// Official brand artwork is fetched from the upstream idn-finlogos SVG catalog.
// Pin the published npm/CDN version that actually exists (2.5.0).
const VERSION = '2.5.0';
const BASE = `https://cdn.jsdelivr.net/npm/idn-finlogos@${VERSION}/dist/icons/`;
const OUT = path.resolve('public/assets/brands');
const brands = [
  // Banks
  ['bca', 'BCA', 'Bank'], ['bni', 'BNI', 'Bank'], ['bri', 'BRI', 'Bank'],
  ['jago', 'Bank Jago', 'Bank'], ['mandiri', 'Bank Mandiri', 'Bank'],
  ['cimb-niaga', 'CIMB Niaga', 'Bank'], ['superbank', 'Superbank', 'Bank'], ['seabank', 'SeaBank', 'Bank'],
  // E-wallets
  ['shopee-pay', 'ShopeePay', 'E-Wallet'], ['ovo', 'OVO', 'E-Wallet'],
  ['gopay', 'GoPay', 'E-Wallet'], ['dana', 'DANA', 'E-Wallet'],
  // Marketplace
  ['tokopedia', 'Tokopedia', 'Marketplace'], ['shopee', 'Shopee', 'Marketplace'],
  ['tiktok-shop', 'TikTok Shop', 'Marketplace'], ['blibli', 'Blibli', 'Marketplace'],
  // Daily / subscriptions
  ['spotify', 'Spotify', 'Daily'], ['netflix', 'Netflix', 'Daily'], ['vidio', 'Vidio', 'Daily'],
  // Financing / installments
  ['kredivo', 'Kredivo', 'Cicilan'], ['indodana', 'Indodana', 'Cicilan'],
  ['home-credit', 'Home Credit', 'Cicilan'], ['bca-finance', 'BCA Finance', 'Cicilan'],
  ['bri-finance', 'BRI Finance', 'Cicilan'], ['adira-finance', 'Adira Finance', 'Cicilan'],
  ['akulaku', 'Akulaku', 'Cicilan'], ['gopaylater', 'GoPay Later', 'Cicilan'],
];

await fs.mkdir(OUT, { recursive: true });
const results = [];
for (const [slug, name, group] of brands) {
  const target = path.join(OUT, `${slug}.svg`);
  try {
    const response = await fetch(`${BASE}${slug}.svg`, { headers: { 'user-agent': 'SOLA-assets-sync/0.8' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const svg = await response.text();
    if (!/<svg[\s>]/i.test(svg) || /<script[\s>]/i.test(svg)) throw new Error('Response bukan SVG yang valid');
    await fs.writeFile(target, svg, 'utf8');
    results.push({ slug, name, group, status: 'downloaded', source: `${BASE}${slug}.svg` });
    console.log(`OK       ${name}`);
  } catch (error) {
    results.push({ slug, name, group, status: 'unavailable', error: String(error) });
    console.log(`SKIP     ${name}: ${error.message}`);
  }
}
const manifest = {
  generated_at: new Date().toISOString(),
  source: 'idn-finlogos',
  source_version: VERSION,
  source_url: 'https://github.com/hafidznoor/idn-finlogos',
  asset_license: 'CC BY-NC 4.0 (non-commercial); individual trademarks belong to their respective owners.',
  attribution: 'Logo artwork sourced from idn-finlogos by Hafidz Noor. https://github.com/hafidznoor/idn-finlogos',
  results,
};
await fs.writeFile(path.join(OUT, 'official-assets-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
const ok = results.filter(x => x.status === 'downloaded').length;
console.log(`\nSelesai: ${ok}/${brands.length} logo resmi tersimpan di ${OUT}`);
if (!ok) process.exitCode = 1;
