// TikTok: video MP4 (tanpa watermark) sekaligus audio MP3. Sumber: tikwm.com (tanpa API key).
import { ApiError, getJson, qs, str } from './core.js';

// tikwm kadang mengembalikan path relatif, mis. "/video/media/..."
const abs = (u) => (!u ? '' : u.startsWith('/') ? `https://www.tikwm.com${u}` : u);

export const tiktok = {
  'tiktok-mp3': async (q) => {
    const url = str(q, 'url', { required: true, max: 500 });
    let u;
    try { u = new URL(url); } catch { throw new ApiError(400, 'Parameter "url" bukan URL yang valid.'); }
    if (!/^https?:$/.test(u.protocol) || !/(^|\.)tiktok\.com$/i.test(u.hostname)) throw new ApiError(400, 'Gunakan link TikTok, mis. https://www.tiktok.com/@user/video/123.');

    const r = await getJson(`https://www.tikwm.com/api/?${qs({ url: u.href, hd: '1' })}`, { timeout: 15000 });
    if (r?.code !== 0 || !r.data) {
      if (/limit/i.test(String(r?.msg || ''))) throw new ApiError(429, 'Layanan sumber sedang membatasi permintaan. Coba lagi sebentar.');
      throw new ApiError(404, 'Video tidak ditemukan atau tidak bisa diambil.');
    }
    const d = r.data;
    return {
      source: 'tikwm.com',
      data: {
        id: d.id,
        judul: d.title || '',
        durasi_detik: d.duration ?? null,
        cover: abs(d.cover),
        author: { username: d.author?.unique_id || '', nama: d.author?.nickname || '' },
        mp4: abs(d.play),
        mp4_hd: abs(d.hdplay),
        mp4_watermark: abs(d.wmplay),
        mp3: abs(d.music || d.music_info?.play),
        musik: { judul: d.music_info?.title || '', artis: d.music_info?.author || '' },
      },
    };
  },
};
