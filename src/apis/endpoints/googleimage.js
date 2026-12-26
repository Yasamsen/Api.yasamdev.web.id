
export default {
  slug: "googleimage",
  name: "Google Image Search",
  description:
    "Mencari gambar melalui Google Images dan mengambil 2 URL gambar secara acak.",

  category: "Scraper",
  method: "GET",
  endpoint: "/api/googleimage",
  icon: "Images",

  parameters: [
    {
      name: "query",
      type: "string",
      required: true,
      description: "Kata kunci pencarian gambar",
      example: "girl japan"
    },
    {
      name: "lang",
      type: "string",
      required: false,
      description: "Bahasa pencarian Google",
      example: "id"
    }
  ],

  responseExample: {
    status: true,
    source: "Google Images",
    query: "girl japan",
    total: 2,
    results: [
      {
        number: 1,
        image: "https://example.com/image1.jpg"
      },
      {
        number: 2,
        image: "https://example.com/image2.jpg"
      }
    ]
  },

  responseFields: [
    {
      name: "status",
      type: "boolean",
      description: "Status permintaan"
    },
    {
      name: "source",
      type: "string",
      description: "Sumber pencarian"
    },
    {
      name: "query",
      type: "string",
      description: "Kata kunci pencarian"
    },
    {
      name: "total",
      type: "number",
      description: "Jumlah gambar ditemukan"
    },
    {
      name: "results",
      type: "array",
      description: "Daftar URL gambar"
    }
  ],

  exampleRequest: "/api/googleimage?query=girl%20japan"
};
