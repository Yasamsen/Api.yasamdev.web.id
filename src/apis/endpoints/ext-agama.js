import { ext } from '../ext-meta.js';

export default [
  ext({
    slug: 'alkitab', name: 'Alkitab', category: 'Referensi', icon: 'BookOpen',
    description: 'Teks Alkitab per pasal atau rentang ayat. Memakai terjemahan Indonesia dari sumber jika tersedia. Tanpa parameter "kitab", endpoint ini menampilkan daftar 66 kitab dan id terjemahan yang tersedia.',
    params: [
      ['kitab', 'string', true, 'Nama kitab (Indonesia/Inggris) atau kode 3 huruf. Kosongkan untuk daftar kitab.', 'Yohanes'],
      ['pasal', 'number', true, 'Nomor pasal.', 3],
      ['ayat', 'number', false, 'Ayat awal. Kosongkan untuk seluruh pasal.', 16],
      ['sampai', 'number', false, 'Ayat akhir untuk rentang.', 17],
      ['terjemahan', 'string', false, 'Id terjemahan dari daftar. Default terjemahan Indonesia pertama.', ''],
    ],
    example: { source: 'HelloAO Free Use Bible API', data: { kitab: { kode: 'JHN', nama: 'Yohanes', nama_inggris: 'John' }, pasal: 3, terjemahan: { id: 'xxx', nama: 'Terjemahan Indonesia', bahasa: 'Indonesian' }, ayat: [{ nomor: 16, teks: '...' }] } },
    fields: [['data.kitab', 'object', 'Kitab yang diminta.'], ['data.terjemahan', 'object', 'Terjemahan yang dipakai.'], ['data.ayat', 'array', 'Daftar ayat (nomor dan teks).'], ['data.catatan', 'string', 'Muncul jika memakai terjemahan Inggris karena belum ada versi Indonesia.']],
  }),
  ext({
    slug: 'hadits', name: 'Hadits', category: 'Islami', icon: 'ScrollText',
    description: 'Hadits berbahasa Arab dengan terjemahan Indonesia dari kitab-kitab utama (Bukhari, Muslim, dan lainnya). Tanpa parameter "kitab", menampilkan daftar kitab.',
    params: [
      ['kitab', 'string', true, 'Id kitab, mis. bukhari atau muslim. Kosongkan untuk daftar kitab.', 'muslim'],
      ['nomor', 'number', false, 'Nomor satu hadits.', 5],
      ['dari', 'number', false, 'Nomor awal untuk rentang (maksimal 20 hadits).', 1],
      ['sampai', 'number', false, 'Nomor akhir rentang. Default dari + 4.', 3],
    ],
    example: { source: 'Hadith API (gading.dev)', data: { kitab: { id: 'muslim', nama: 'HR. Muslim', jumlah_hadits: 4930 }, hadits: [{ nomor: 5, arab: '...', terjemahan: '...' }] } },
    fields: [['data.kitab', 'object', 'Info kitab.'], ['data.hadits', 'array', 'Daftar hadits: nomor, teks Arab, terjemahan Indonesia.']],
  }),
  ext({
    slug: 'asmaul-husna', name: 'Asmaul Husna', category: 'Islami', icon: 'Sparkles',
    description: '99 nama Allah lengkap dengan tulisan Arab, latin, dan artinya. Bisa diambil per nomor atau dicari lewat kata.',
    params: [
      ['nomor', 'number', false, 'Nomor 1\u201399. Kosongkan untuk semua.', 1],
      ['cari', 'string', false, 'Cari di nama latin atau arti.', 'pengasih'],
    ],
    example: { source: 'Data lokal', data: { asma: { nomor: 1, arab: '\u0627\u0644\u0631\u064e\u0651\u062d\u0652\u0645\u064e\u0646\u064f', latin: 'Ar-Rahman', arti: 'Yang Maha Pengasih' } } },
    fields: [['data.asma', 'object | array', 'Satu nama, atau daftar jika "nomor" kosong.'], ['data.jumlah', 'number', 'Jumlah hasil (mode daftar).']],
  }),
];
