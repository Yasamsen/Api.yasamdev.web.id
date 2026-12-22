// SEMENTARA: probe sumber data (ronde 3). Akan diganti endpoint sungguhan.
import { UA } from './core.js';

const AL = async (query, variables) => {
  const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(8000) });
  return { status: r.status, body: (await r.text()).slice(0, 700) };
};

export const more = {
  'probe-temp': async () => {
    const out = [];
    const get = async (name, u, n) => {
      try {
        const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
        const t = await r.text();
        out.push({ name, status: r.status, bytes: t.length, body: t.slice(0, n).replace(/\s+/g, ' ') });
      } catch (e) { out.push({ name, error: String(e?.message || e) }); }
    };
    await Promise.all([
      get('doa-item', 'https://equran.id/api/doa/1', 700),
      get('wiki-media-id', 'https://en.wikipedia.org/api/rest_v1/page/media-list/Indonesia', 900),
      get('animechan-anime', 'https://api.animechan.io/v1/quotes/random?anime=naruto', 400),
      get('nekos-hug', 'https://nekos.best/api/v2/hug', 300),
      (async () => {
        try {
          const a = await AL('query($s:String){Page(perPage:1){media(search:$s,type:ANIME,isAdult:false){id title{romaji english} format status episodes season seasonYear averageScore genres studios(isMain:true){nodes{name}} description(asHtml:false) coverImage{large} siteUrl nextAiringEpisode{episode airingAt}}}}', { s: 'One Piece' });
          out.push({ name: 'anilist-anime', ...a });
          const t0 = Math.floor(Date.now() / 1000);
          const b = await AL('query($a:Int,$b:Int){Page(perPage:2){airingSchedules(airingAt_greater:$a,airingAt_lesser:$b,sort:TIME){episode airingAt media{title{romaji} siteUrl isAdult}}}}', { a: t0, b: t0 + 86400 });
          out.push({ name: 'anilist-schedule', ...b });
          const c = await AL('query($s:String){Page(perPage:1){characters(search:$s){name{full native} gender age dateOfBirth{month day} description image{large} siteUrl media(perPage:2){nodes{title{romaji}}}}}}', { s: 'Naruto Uzumaki' });
          out.push({ name: 'anilist-char', ...c });
        } catch (e) { out.push({ name: 'anilist', error: String(e?.message || e) }); }
      })(),
    ]);
    return { source: 'probe', data: out.sort((a, b) => String(a.name).localeCompare(String(b.name))) };
  },
};
