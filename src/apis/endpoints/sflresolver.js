
export default {
  slug: "sflresolver",
  name: "SFL Link Resolver",
  description:
    "Memeriksa dan mengikuti redirect HTTP standar dari link pendek SFL.",

  category: "Scraper",
  method: "GET",
  endpoint: "/api/sflresolver",
  icon: "Link",

  parameters: [
    {
      name: "url",
      type: "string",
      required: true,
      description: "URL pendek dari sfl.gl",
      example: "https://sfl.gl/gOfplaB"
    }
  ],

  responseExample: {
    status: true,
    source: "SFL Link Resolver",
    data: {
      originalUrl: "https://sfl.gl/gOfplaB",
      finalUrl: "https://example.com/",
      resolved: true
    },
    chain: [
      {
        url: "https://sfl.gl/gOfplaB",
        status: 302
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
      name: "data.originalUrl",
      type: "string",
      description: "URL awal"
    },
    {
      name: "data.finalUrl",
      type: "string",
      description: "URL terakhir yang dicapai"
    },
    {
      name: "data.resolved",
      type: "boolean",
      description: "Status resolusi redirect"
    },
    {
      name: "chain",
      type: "array",
      description: "Riwayat redirect dan HTTP status"
    }
  ],

  exampleRequest:
    "/api/sflresolver?url=https://sfl.gl/gOfplaB"
};
