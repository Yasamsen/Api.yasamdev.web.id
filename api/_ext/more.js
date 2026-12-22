// SEMENTARA: probe sumber data (ronde 2). Akan diganti endpoint sungguhan.
import { UA } from './core.js';

const GET = [
  ['sabda-full', 'https://alkitab.sabda.org/api/passage.php?passage=Yoh+3:16-17', 700],
  ['sabda-ver', 'https://alkitab.sabda.org/api/passage.php?passage=Yoh+3:16&ver=ayt', 400],
  ['sabda-versions', 'https://alkitab.sabda.org/api/bible.php', 500],
  ['beeble-list', 'https://beeble.vercel.app/api/v1/passage/list', 400],
  ['nekos-endpoints', 'https://nekos.best/api/v2/endpoints', 500],
  ['nekos-waifu', 'https://nekos.best/api/v2/waifu', 400],
  ['nekosapi', 'https://api.nekosapi.com/v4/images/random?rating=safe&limit=1', 400],
  ['otakugifs', 'https://api.otakugifs.xyz/gif?reaction=hug', 200],
  ['commons', 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=Indonesia%20landscape&gsrnamespace=6&gsrlimit=3&prop=imageinfo&iiprop=url|mime&iiurlwidth=800&format=json', 700],
  ['equran-surat', 'https://equran.id/api/v2/surat/1', 300],
  ['kitsu-char', 'https://kitsu.io/api/edge/characters?filter[name]=naruto&page[limit]=1', 400],
];

export const more = {
  'probe-temp': async () => {
    const out = [];
    await Promise.all(GET.map(async ([name, u, n]) => {
      try {
        const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
        const t = await r.text();
        out.push({ name, status: r.status, bytes: t.length, body: t.slice(0, n).replace(/\s+/g, ' ') });
      } catch (e) { out.push({ name, error: String(e?.message || e) }); }
    }));
    return { source: 'probe', data: out.sort((a, b) => String(a.name).localeCompare(String(b.name))) };
  },
};
