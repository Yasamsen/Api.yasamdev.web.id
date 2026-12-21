// Helper dokumentasi untuk endpoint tambahan yang ditangani api/ext.js.
// Semua endpoint ini publik (tanpa login & tanpa kuota harian), dibatasi 60 request/menit per IP.
const SITE = 'https://api.yasamdev.web.id';

/**
 * params: [nama, tipe, wajib, deskripsi, contoh]
 * fields: [nama, tipe, deskripsi]
 */
export function ext({ slug, name, description, category, icon, params = [], example = {}, fields = [] }) {
  const parameters = params.map(([n, type, required, desc, ex]) => ({ name: n, type, required, description: desc, example: ex }));
  const query = parameters.filter((p) => p.required).map((p) => `${encodeURIComponent(p.name)}=${encodeURIComponent(p.example)}`).join('&');
  return {
    slug,
    name,
    description,
    category,
    method: 'GET',
    endpoint: `/api/${slug}`,
    icon,
    public: true,
    parameters,
    responseExample: { status: true, ...example },
    responseFields: fields.map(([n, type, desc]) => ({ name: n, type, description: desc })),
    exampleRequest: `${SITE}/api/${slug}${query ? `?${query}` : ''}`,
  };
}
