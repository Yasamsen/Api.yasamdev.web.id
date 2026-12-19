// SEMENTARA: dipakai untuk menelusuri respons REST Countries. Akan dihapus.
import { UA } from './core.js';

export const extra = {
  negara: async (q) => {
    if (!q.debug) return null;
    const name = encodeURIComponent(q.name || 'Indonesia');
    const urls = [
      `https://restcountries.com/v3.1/name/${name}`,
      `https://restcountries.com/v3.1/name/${name}?fields=name,capital,cca2`,
      `https://restcountries.com/v3.1/alpha/id?fields=name,capital,cca2`,
    ];
    const out = [];
    for (const u of urls) {
      try {
        const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
        const t = await r.text();
        out.push({ url: u, status: r.status, type: r.headers.get('content-type'), body: t.slice(0, 300) });
      } catch (e) { out.push({ url: u, error: String(e?.message || e) }); }
    }
    return { source: 'debug', data: out };
  },
};
