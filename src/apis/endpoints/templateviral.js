
export default {
  slug: "templateviral",
  name: "Template Viral Scraper",
  description:
    "Mengambil informasi template, katalog, pencarian, statistik, kategori, dan informasi media dari Template Viral.",

  category: "Scraper",
  method: "GET",
  endpoint: "/api/templateviral",
  icon: "Clapperboard",

  parameters: [
    {
      name: "action",
      type: "string",
      required: false,
      description: "Aksi yang ingin dijalankan: info, catalog, search, resolve, render, facets, stats.",
      example: "info"
    },
    {
      name: "id",
      type: "string",
      required: false,
      description: "ID template untuk mengambil informasi atau memeriksa media.",
      example: "532"
    },
    {
      name: "query",
      type: "string",
      required: false,
      description: "Kata kunci untuk mencari template.",
      example: "viral"
    },
    {
      name: "url",
      type: "string",
      required: false,
      description: "URL halaman Template Viral untuk di-resolve.",
      example: "https://templateviral.web.id/id/t/532"
    },
    {
      name: "lang",
      type: "string",
      required: false,
      description: "Bahasa halaman: id atau en.",
      example: "id"
    },
    {
      name: "limit",
      type: "number",
      required: false,
      description: "Batas jumlah hasil katalog atau pencarian, maksimal 100.",
      example: "20"
    }
  ],

  responseExample: {
    status: true,
    source: "Template Viral",
    data: {
      id: "532",
      found: true,
      title: "Contoh Template",
      app: "capcut",
      ratio: "9:16",
      duration_s: 15,
      slots: 5,
      author: "Creator",
      songs: [],
      texts: [],
      related: [],
      url: "https://templateviral.web.id/id/t/532",
      assets: {
        cover_webp: "https://templateviral.web.id/api/t/532/cover.webp",
        cover_jpeg: "https://templateviral.web.id/api/t/532/cover",
        preview_mp4: "https://templateviral.web.id/api/t/532/preview.mp4"
      }
    }
  },

  responseFields: [
    {
      name: "status",
      type: "boolean",
      description: "Status keberhasilan permintaan."
    },
    {
      name: "source",
      type: "string",
      description: "Nama sumber data."
    },
    {
      name: "data",
      type: "object",
      description: "Informasi template atau hasil aksi yang diminta."
    }
  ],

  exampleRequest:
    "https://samapi.example.com/api/templateviral?action=info&id=532"
};
