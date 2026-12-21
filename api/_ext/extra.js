// SEMENTARA: probe sumber data pengganti. Akan dihapus.
import { UA } from './core.js';

const PROBES = {
  negara: [
    'https://raw.githubusercontent.com/mledoze/countries/master/dist/countries.json',
    'https://api.worldbank.org/v2/country/ID/indicator/SP.POP.TOTL?format=json&mrv=1',
  ],
  translate: [
    'https://lingva.thedaviddelta.com/api/v1/en/id/Good%20morning',
    'https://lingva.ml/api/v1/en/id/Good%20morning',
    'https://api.mymemory.translated.net/get?q=Good%20morning&langpair=en%7Cid&de=admin%40example.com',
  ],
};

export const extra = {
  negara: (q) => probe('negara', q),
  translate: (q) => probe('translate', q),
};

async function probe(key, q) {
  if (!q.debug) return null;
  const out = [];
  for (const u of PROBES[key]) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(9000) });
      const t = await r.text();
      out.push({ url: u, status: r.status, bytes: t.length, body: t.slice(0, 400) });
    } catch (e) { out.push({ url: u, error: String(e?.message || e) }); }
  }
  return { source: 'debug', data: out };
}
