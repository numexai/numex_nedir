// Sürüm numaralarını ve Numexpedia makale sayısını numexai.com.tr'den yeniler; tanıtım metinleri geride kalmasın.
// YALNIZ SAYILARI DEĞİŞTİRİR: scripts/surum-sayac.json'daki eski değeri metinde bulur, yenisini yazar.
// Kaynak okunamazsa ya da değer beklenmedikse o sayı olduğu gibi kalır.
// Yerel deneme: SURUM_KAYNAK=/yol/ornek.json node scripts/surum-esitle.mjs   ({ codex, cli, makale, mb })
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const SITE = 'https://www.numexai.com.tr';
const SAYAC = 'scripts/surum-sayac.json';
const surumMu = (v) => /^\d+\.\d+\.\d+$/.test(v || '');
const al = async (yol) => { try { const r = await fetch(SITE + yol, { signal: AbortSignal.timeout(20000) }); return r.ok ? await r.json() : {}; } catch { return {}; } };

async function oku() {
  if (process.env.SURUM_KAYNAK) return JSON.parse(readFileSync(process.env.SURUM_KAYNAK, 'utf8'));
  const [s, ayar] = await Promise.all([al('/api/sayilar'), al('/api/public-config')]);
  return { codex: s.surum?.codex, cli: s.surum?.cli, makale: s.sayi?.makale, mb: Math.round((ayar.vscodeDownloadBytes || 0) / 1048576) };
}

export function metniGuncelle(md, eski, yeni) {
  for (const ad of ['codex', 'cli']) md = md.replace(new RegExp(`(?<![\\d.])${eski[ad].replaceAll('.', '\\.')}(?![\\d.]*\\d)`, 'g'), yeni[ad]);
  md = md.replace(new RegExp(`~${eski.mb} MB`, 'g'), `~${yeni.mb} MB`);
  return md.split('\n').map((satir) => satir
    .replace(new RegExp(`(?<![\\d.])${eski.makale}(?= (makale|articles))`, 'g'), yeni.makale)
    .replace(new RegExp(`^\\| \\*\\*${eski.makale}\\*\\*(?= \\| (Türkçe makale|Articles in Numexpedia|\\*\\*\\d+\\*\\* \\| \\*\\*₺0))`), `| **${yeni.makale}**`)).join('\n');
}

const eski = JSON.parse(readFileSync(SAYAC, 'utf8')), gelen = await oku(), yeni = { ...eski };
for (const ad of ['codex', 'cli']) if (surumMu(gelen[ad])) yeni[ad] = gelen[ad];
if (gelen.makale >= eski.makale * 0.8) yeni.makale = gelen.makale;
if (gelen.mb > 20) yeni.mb = gelen.mb;

if (JSON.stringify(yeni) === JSON.stringify(eski)) console.log('Sürümler — değişiklik yok');
else {
  for (const dosya of execSync('git ls-files "*.md"', { encoding: 'utf8' }).trim().split('\n')) {
    const md = readFileSync(dosya, 'utf8'), guncel = metniGuncelle(md, eski, yeni);
    if (guncel !== md) { writeFileSync(dosya, guncel); console.log(`${dosya} güncellendi`); }
  }
  writeFileSync(SAYAC, JSON.stringify(yeni, null, 2) + '\n');
  console.log('Önce', JSON.stringify(eski), '→ şimdi', JSON.stringify(yeni));
}
