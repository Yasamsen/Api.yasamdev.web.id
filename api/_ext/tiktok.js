// TikTok downloader (video MP4 + audio MP3). Didaftarkan lewat api/_ext/handler.js, jadi MENGGANTIKAN handleTiktok lama
// di api/index.js (rute ext dicek sebelum switch). Tetap lewat userGate/adminGate/statistik seperti biasa.
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { writeFile, readFile, unlink } from 'node:fs/promises';
import axios from 'axios';
import * as cheerio from 'cheerio';
import NodeFormData from 'form-data';
import { ApiError, str } from './core.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36';
const isTiktokHost = (h) => h === 'tiktok.com' || h.endsWith('.tiktok.com');

async function download(url, headers) {
  const r = await axios.get(url, { headers, responseType: 'arraybuffer', timeout: 60000, maxContentLength: 80 * 1024 * 1024 });
  return { buf: Buffer.from(r.data), type: String(r.headers['content-type'] || '') };
}

async function upload(buf, filename, contentType) {
  const form = new NodeFormData();
  form.append('file', buf, { filename, contentType });
  const r = await axios.post('https://cdn.zass.in/upload', form, {
    headers: { ...form.getHeaders() }, maxContentLength: Infinity, maxBodyLength: Infinity, timeout: 60000,
  });
  return { url: r.data?.url, size: r.data?.size };
}

// TikTok menyajikan audio sebagai M4A (AAC). Ubah ke MP3 sungguhan dengan ffmpeg (paket ffmpeg-static).
async function toMp3(buf) {
  const ffmpeg = (await import('ffmpeg-static').catch(() => null))?.default;
  if (!ffmpeg) throw new Error('ffmpeg tidak tersedia');
  const id = crypto.randomUUID();
  const inp = `/tmp/${id}.m4a`;
  const out = `/tmp/${id}.mp3`;
  await writeFile(inp, buf);
  try {
    await new Promise((resolve, reject) => {
      const p = spawn(ffmpeg, ['-y', '-i', inp, '-vn', '-codec:a', 'libmp3lame', '-b:a', '128k', out], { stdio: 'ignore' });
      const timer = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('ffmpeg timeout')); }, 25000);
      p.on('error', (e) => { clearTimeout(timer); reject(e); });
      p.on('close', (code) => { clearTimeout(timer); return code === 0 ? resolve() : reject(new Error(`ffmpeg keluar dengan kode ${code}`)); });
    });
    return await readFile(out);
  } finally {
    unlink(inp).catch(() => {});
    unlink(out).catch(() => {});
  }
}

export const tiktokExt = {
  tiktok: async (q) => {
    const raw = str(q, 'url', { required: true, max: 500 }).replace(/\/+$/, '');
    let u;
    try { u = new URL(raw); } catch { throw new ApiError(400, 'Parameter "url" bukan URL yang valid.'); }
    if (!/^https?:$/.test(u.protocol) || !isTiktokHost(u.hostname)) throw new ApiError(400, 'URL harus berasal dari tiktok.com (termasuk link pendek vt.tiktok.com / vm.tiktok.com).');

    let page;
    try {
      page = await axios.get(u.href, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8' }, timeout: 20000 });
    } catch { throw new ApiError(502, 'Gagal membuka halaman TikTok.'); }
    const finalHost = (() => { try { return new URL(page.request?.res?.responseUrl || u.href).hostname; } catch { return u.hostname; } })();
    if (!isTiktokHost(finalHost)) throw new ApiError(400, 'Link dialihkan ke luar TikTok, ditolak.');

    const cookies = (page.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
    const script = cheerio.load(page.data)('#__UNIVERSAL_DATA_FOR_REHYDRATION__').text();
    if (!script) throw new ApiError(502, 'Data video TikTok tidak ditemukan (halaman tidak memuat data).');
    let item;
    try { item = JSON.parse(script)?.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct; } catch { /* diabaikan */ }
    if (!item) throw new ApiError(404, 'Data video TikTok tidak ditemukan. Pastikan link video publik.');
    const videoUrl = item.video?.playAddr;
    if (!videoUrl) throw new ApiError(404, 'URL video tidak ditemukan.');

    const headers = { 'User-Agent': UA, Referer: 'https://www.tiktok.com/', Cookie: cookies };
    const user = item.author?.uniqueId || 'tiktok';
    const audioUrl = item.music?.playUrl;

    const videoJob = (async () => {
      const v = await download(videoUrl, headers);
      return upload(v.buf, `${user}_video.mp4`, 'video/mp4');
    })();
    const audioJob = audioUrl ? (async () => {
      const a = await download(audioUrl, headers);
      const isMp3 = /mpeg|mp3/i.test(a.type);
      if (isMp3) return { ...(await upload(a.buf, `${user}_audio.mp3`, 'audio/mpeg')), format: 'mp3' };
      try {
        const mp3 = await toMp3(a.buf);
        return { ...(await upload(mp3, `${user}_audio.mp3`, 'audio/mpeg')), format: 'mp3' };
      } catch (e) {
        console.error('tiktok toMp3:', e?.message || e); // cadangan: kirim apa adanya (M4A)
        return { ...(await upload(a.buf, `${user}_audio.m4a`, 'audio/mp4')), format: 'm4a' };
      }
    })() : Promise.reject(new Error('Video ini tidak punya data audio.'));

    const [vRes, aRes] = await Promise.allSettled([videoJob, audioJob]);
    if (vRes.status === 'rejected') {
      throw new ApiError(502, `Gagal memproses video: ${vRes.reason?.response?.data?.message || vRes.reason?.message || 'Unknown error'}`);
    }
    const audio = aRes.status === 'fulfilled'
      ? {
        cdn_url: aRes.value.url, file_size: aRes.value.size, format: aRes.value.format,
        title: item.music?.title || '', author: item.music?.authorName || '', original: !!item.music?.original, duration: item.music?.duration ?? null,
      }
      : null;

    return {
      data: {
        source_url: raw,
        cdn_url: vRes.value.url,
        file_size: vRes.value.size,
        description: item.desc,
        author: { username: item.author?.uniqueId, nickname: item.author?.nickname, avatar: item.author?.avatarLarger },
        stats: { play_count: item.stats?.playCount, like_count: item.stats?.diggCount, comment_count: item.stats?.commentCount, share_count: item.stats?.shareCount },
        video: { duration: item.video?.duration, cover: item.video?.cover, format: item.video?.format },
        audio,
        ...(audio ? {} : { audio_error: aRes.reason?.message || 'Audio tidak tersedia.' }),
      },
    };
  },
};
