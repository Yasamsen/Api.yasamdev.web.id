export default {
  slug: "tiktok",
  name: "TikTok Downloader",
  description: "Download video TikTok (MP4) dan audionya (MP3), keduanya diunggah ke CDN. Link pendek vt.tiktok.com / vm.tiktok.com juga didukung.",
  category: "Downloader",
  method: "GET",
  endpoint: "/api/tiktok",
  icon: "Music2",

  parameters: [
    {
      name: "url",
      type: "string",
      required: true,
      description: "TikTok video URL",
      example: "https://www.tiktok.com/@user/video/123456"
    }
  ],

  responseExample: {
    status: true,
    data: {
      source_url: "https://www.tiktok.com/@user/video/123456",
      cdn_url: "https://cdn.zass.in/xxxx.mp4",
      file_size: 1843200,
      description: "Caption video",
      author: { username: "user", nickname: "User", avatar: "https://..." },
      stats: { play_count: 1000, like_count: 100, comment_count: 10, share_count: 5 },
      video: { duration: 15, cover: "https://...", format: "mp4" },
      audio: {
        cdn_url: "https://cdn.zass.in/xxxx.mp3",
        file_size: 240000,
        format: "mp3",
        title: "original sound - user",
        author: "user",
        original: true,
        duration: 15
      }
    }
  },

  responseFields: [
    { name: "data.cdn_url", type: "string", description: "Link video MP4 di CDN." },
    { name: "data.audio.cdn_url", type: "string", description: "Link audio MP3 di CDN. null jika video tidak punya audio." },
    { name: "data.audio.format", type: "string", description: "mp3 (atau m4a bila TikTok hanya menyediakan format itu)." },
    { name: "data.audio_error", type: "string", description: "Muncul hanya jika audio gagal diproses; video tetap berhasil." }
  ],

  exampleRequest:
    "https://samapi.example.com/api/tiktok?url=https://www.tiktok.com/@user/video/123456"
};
