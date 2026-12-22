// SEMENTARA: probe sumber data. Akan diganti endpoint sungguhan.
import { UA } from './core.js';

const GET = [
  'https://beeble.vercel.app/api/v1/passage/Yoh/3?ver=tb',
  'https://alkitab.sabda.org/api/passage.php?passage=Yoh+3:16',
  'https://bible-api.com/john+3:16?translation=kjv',
  'https://nekos.best/api/v2/neko',
  'https://api.waifu.pics/sfw/waifu',
  'https://api.jikan.moe/v4/top/anime?limit=1',
  'https://api.animechan.io/v1/quotes/random',
  'https://kitsu.io/api/edge/trending/anime?limit=1',
  'https://equran.id/api/doa',
  'https://equran.id/api/v2/doa',
  'https://api.hadith.gading.dev/books',
  'https://en.wikipedia.org/api/rest_v1/page/summary/Indonesia',
];

export const more = {
  'probe-temp': async () => {
    const out = [];
    await Promise.all(GET.map(async (u) => {
      try {
        const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
        const t = await r.text();
        out.push({ url: u, status: r.status, bytes: t.length, body: t.slice(0, 160).replace(/\s+/g, ' ') });
      } catch (e) { out.push({ url: u, error: String(e?.message || e) }); }
    }));
    try {
      const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA }, body: JSON.stringify({ query: '{ Media(search: "Naruto", type: ANIME) { id title { romaji } averageScore } }' }), signal: AbortSignal.timeout(8000) });
      const t = await r.text();
      out.push({ url: 'anilist POST', status: r.status, body: t.slice(0, 160) });
    } catch (e) { out.push({ url: 'anilist POST', error: String(e?.message || e) }); }
    return { source: 'probe', data: out.sort((a, b) => String(a.url).localeCompare(String(b.url))) };
  },
};
