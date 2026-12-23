import { ext } from '../ext-meta.js';

export default [
  ext({
    slug: 'tiktok-mp3', name: 'TikTok MP4 + MP3', category: 'Downloader', icon: 'Music2',
    description: 'Ambil link video TikTok (MP4 tanpa watermark, HD, dan ber-watermark) sekaligus audio MP3 dari satu link.',
    params: [['url', 'string', true, 'Link video TikTok.', 'https://www.tiktok.com/@user/video/123456']],
    example: { source: 'tikwm.com', data: { id: '123456', judul: 'Judul video', durasi_detik: 29, cover: 'https://...', author: { username: 'user', nama: 'User' }, mp4: 'https://...', mp4_hd: 'https://...', mp4_watermark: 'https://...', mp3: 'https://...', musik: { judul: 'original sound', artis: 'user' } } },
    fields: [['data.mp4', 'string', 'Video tanpa watermark.'], ['data.mp3', 'string', 'Audio MP3.']],
  }),
];
