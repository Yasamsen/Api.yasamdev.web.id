// Daftar 66 kitab Alkitab: [kode USFM, nama Indonesia, nama Inggris, jumlah pasal]
export const KITAB = [
  ['GEN', 'Kejadian', 'Genesis', 50], ['EXO', 'Keluaran', 'Exodus', 40], ['LEV', 'Imamat', 'Leviticus', 27],
  ['NUM', 'Bilangan', 'Numbers', 36], ['DEU', 'Ulangan', 'Deuteronomy', 34], ['JOS', 'Yosua', 'Joshua', 24],
  ['JDG', 'Hakim-hakim', 'Judges', 21], ['RUT', 'Rut', 'Ruth', 4], ['1SA', '1 Samuel', '1 Samuel', 31],
  ['2SA', '2 Samuel', '2 Samuel', 24], ['1KI', '1 Raja-raja', '1 Kings', 22], ['2KI', '2 Raja-raja', '2 Kings', 25],
  ['1CH', '1 Tawarikh', '1 Chronicles', 29], ['2CH', '2 Tawarikh', '2 Chronicles', 36], ['EZR', 'Ezra', 'Ezra', 10],
  ['NEH', 'Nehemia', 'Nehemiah', 13], ['EST', 'Ester', 'Esther', 10], ['JOB', 'Ayub', 'Job', 42],
  ['PSA', 'Mazmur', 'Psalms', 150], ['PRO', 'Amsal', 'Proverbs', 31], ['ECC', 'Pengkhotbah', 'Ecclesiastes', 12],
  ['SNG', 'Kidung Agung', 'Song of Solomon', 8], ['ISA', 'Yesaya', 'Isaiah', 66], ['JER', 'Yeremia', 'Jeremiah', 52],
  ['LAM', 'Ratapan', 'Lamentations', 5], ['EZK', 'Yehezkiel', 'Ezekiel', 48], ['DAN', 'Daniel', 'Daniel', 12],
  ['HOS', 'Hosea', 'Hosea', 14], ['JOL', 'Yoel', 'Joel', 3], ['AMO', 'Amos', 'Amos', 9],
  ['OBA', 'Obaja', 'Obadiah', 1], ['JON', 'Yunus', 'Jonah', 4], ['MIC', 'Mikha', 'Micah', 7],
  ['NAM', 'Nahum', 'Nahum', 3], ['HAB', 'Habakuk', 'Habakkuk', 3], ['ZEP', 'Zefanya', 'Zephaniah', 3],
  ['HAG', 'Hagai', 'Haggai', 2], ['ZEC', 'Zakharia', 'Zechariah', 14], ['MAL', 'Maleakhi', 'Malachi', 4],
  ['MAT', 'Matius', 'Matthew', 28], ['MRK', 'Markus', 'Mark', 16], ['LUK', 'Lukas', 'Luke', 24],
  ['JHN', 'Yohanes', 'John', 21], ['ACT', 'Kisah Para Rasul', 'Acts', 28], ['ROM', 'Roma', 'Romans', 16],
  ['1CO', '1 Korintus', '1 Corinthians', 16], ['2CO', '2 Korintus', '2 Corinthians', 13], ['GAL', 'Galatia', 'Galatians', 6],
  ['EPH', 'Efesus', 'Ephesians', 6], ['PHP', 'Filipi', 'Philippians', 4], ['COL', 'Kolose', 'Colossians', 4],
  ['1TH', '1 Tesalonika', '1 Thessalonians', 5], ['2TH', '2 Tesalonika', '2 Thessalonians', 3],
  ['1TI', '1 Timotius', '1 Timothy', 6], ['2TI', '2 Timotius', '2 Timothy', 4], ['TIT', 'Titus', 'Titus', 3],
  ['PHM', 'Filemon', 'Philemon', 1], ['HEB', 'Ibrani', 'Hebrews', 13], ['JAS', 'Yakobus', 'James', 5],
  ['1PE', '1 Petrus', '1 Peter', 5], ['2PE', '2 Petrus', '2 Peter', 3], ['1JN', '1 Yohanes', '1 John', 5],
  ['2JN', '2 Yohanes', '2 John', 1], ['3JN', '3 Yohanes', '3 John', 1], ['JUD', 'Yudas', 'Jude', 1],
  ['REV', 'Wahyu', 'Revelation', 22],
];

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const INDEX = new Map();
for (const k of KITAB) {
  for (const key of [k[0], k[1], k[2]]) INDEX.set(norm(key), k);
}
// Singkatan umum
const ALIAS = { mzm: 'PSA', mazmurdaud: 'PSA', psalm: 'PSA', kis: 'ACT', kisahrasul: 'ACT', kisahparaRasul: 'ACT', wah: 'REV', wahyuyohanes: 'REV', why: 'REV', rev: 'REV', yoh: 'JHN', mat: 'MAT', mrk: 'MRK', mar: 'MRK', luk: 'LUK', kej: 'GEN', kel: 'EXO', ams: 'PRO', yes: 'ISA' };
for (const [a, code] of Object.entries(ALIAS)) {
  const k = KITAB.find((x) => x[0] === code);
  if (k && !INDEX.has(norm(a))) INDEX.set(norm(a), k);
}

export function cariKitab(input) {
  return INDEX.get(norm(input)) || null;
}
