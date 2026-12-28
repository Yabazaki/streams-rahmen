// Liest die öffentliche Stream-Zahl eines Songs von der Spotify-Seite
// und schreibt sie nach streams.json. Läuft als GitHub-Action (siehe
// .github/workflows/streams.yml), braucht keinen Spotify-Login.
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const TRACK_ID = process.env.TRACK_ID || '5GTzoGOVwMiFnbovKeMLXv';
const DATEI = 'streams.json';

const heute = new Date().toISOString().slice(0, 10);
const alt = existsSync(DATEI)
  ? JSON.parse(readFileSync(DATEI, 'utf8'))
  : { streams: 0, plus: 0, stand: heute, geprueft: heute };

const browser = await chromium.launch();
let text = '';
try {
  const seite = await browser.newPage({ locale: 'de-DE' });
  await seite.goto(`https://open.spotify.com/intl-de/track/${TRACK_ID}`, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  const feld = seite.locator('[data-testid="playcount"]').first();
  await feld.waitFor({ timeout: 60000 });
  text = ((await feld.textContent()) ?? '').trim();
} finally {
  await browser.close();
}

// Erwartet wird eine reine Zahl wie "1.178" oder "1,178".
// Unter 1.000 Streams zeigt Spotify nur "<1.000", das wird abgelehnt.
if (!/^[\d.,\s]+$/.test(text)) {
  console.error(`Unerwarteter Text im Stream-Feld: "${text}"`);
  process.exit(1);
}
const streams = Number(text.replace(/\D/g, ''));
if (!Number.isInteger(streams) || streams <= 0) {
  console.error(`Keine gültige Zahl gelesen: "${text}"`);
  process.exit(1);
}

const neu = { ...alt, geprueft: heute };
if (streams !== alt.streams) {
  neu.plus = alt.streams > 0 ? streams - alt.streams : 0;
  neu.streams = streams;
  neu.stand = heute;
}

writeFileSync(DATEI, JSON.stringify(neu) + '\n');
console.log(`Streams: ${neu.streams} (letzte Änderung ${neu.plus >= 0 ? '+' : ''}${neu.plus} am ${neu.stand})`);
