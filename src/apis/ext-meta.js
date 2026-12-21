// Helper dokumentasi untuk endpoint tambahan yang ditangani api/_ext/handler.js.
// Sama seperti endpoint lain: perlu login / API key dan memakai kuota harian (1 kuota per request).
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
    parameters,
    responseExample: { status: true, ...example },
    responseFields: fields.map(([n, type, desc]) => ({ name: n, type, description: desc })),
    exampleRequest: `${SITE}/api/${slug}${query ? `?${query}` : ''}`,
  };
}
