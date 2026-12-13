"use client";

import JSZip from "jszip";

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const DATABASE_NAME = "lbm-sk-nonbatch-library";
const STORE_NAME = "templates";
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type SkNonBatchCategory = "instruktur" | "produktivitas" | "softskill" | "dudi";
export type SkNonBatchRow = { no?: string; nama?: string; pengganti?: string; jabatan?: string; unit?: string; materi?: string; jp?: string };
export type SkNonBatchRecord = {
  id: string; category: SkNonBatchCategory; program: string; programName: string; jurusan: string;
  fileName: string; number: string; signatureDate: string; trainingStart: string; trainingEnd: string;
  activityPhrase: string; trainingLocation: string; totalJP: string; rows: SkNonBatchRow[];
};
type StoredRecord = SkNonBatchRecord & { data: ArrayBuffer };
export type SkNonBatchFields = {
  id: string; category: SkNonBatchCategory; program: string; programName: string; jurusan: string;
  nomorSk: string; tanggalPenetapan: string; tanggalPelaksanaan: string; tanggalMulaiPelatihan: string;
  tanggalSelesaiPelatihan: string; lokasiPelatihan: string; namaInstruktur: string;
  instrukturPengganti: string; rows: SkNonBatchRow[];
};

const PROGRAMS = [
  { id: "digital-marketing", name: "Digital Marketing", jurusan: "Bisnis dan Manajemen" },
  { id: "menjahit-pakaian-sesuai-style", name: "Menjahit Pakaian Sesuai Style", jurusan: "Garment Apparel" },
  { id: "menjahit-pakaian-wanita-dewasa", name: "Menjahit Pakaian Wanita Dewasa", jurusan: "Garment Apparel" },
  { id: "pembuatan-roti-dan-kue-i", name: "Pembuatan Roti dan Kue I", jurusan: "Processing" },
  { id: "pembuatan-roti-dan-kue-ii", name: "Pembuatan Roti dan Kue II", jurusan: "Processing" },
  { id: "penata-rambut-junior", name: "Penata Rambut Junior", jurusan: "Tata Kecantikan" },
  { id: "peracikan-minuman-kopi-i", name: "Peracikan Minuman Kopi I", jurusan: "Pariwisata" },
  { id: "peracikan-minuman-kopi-ii", name: "Peracikan Minuman Kopi II", jurusan: "Pariwisata" },
  { id: "teknisi-ac-residensial", name: "Teknisi AC Residensial", jurusan: "Refrigeration" },
].sort((a, b) => b.name.length - a.name.length);

const CATEGORY_FOLDERS: Record<string, SkNonBatchCategory> = {
  "SK INSTRUKTUR NON BATCH": "instruktur",
  "SK PRODUKTIVITAS NON BATCH": "produktivitas",
  "SK SOFTSKILL NON BATCH": "softskill",
  "SK DUDI NON BATCH": "dudi",
};

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("Penyimpanan lokal browser tidak tersedia."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Penyimpanan template SK gagal dibuka."));
  });
}

function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Struktur dokumen Word tidak dapat dibaca.");
  return doc;
}
function paragraphs(doc: Document): Element[][] {
  return Array.from(doc.getElementsByTagNameNS(WORD_NS, "p")).map(p => Array.from(p.getElementsByTagNameNS(WORD_NS, "t")));
}
function paragraphText(nodes: Element[]): string { return nodes.map(n => n.textContent ?? "").join(""); }
function tableRows(table: Element): Element[] { return Array.from(table.children).filter(el => el.localName === "tr"); }
function tableCells(row: Element): Element[] { return Array.from(row.children).filter(el => el.localName === "tc"); }
function directParagraphs(cell: Element): Element[] { return Array.from(cell.children).filter(el => el.localName === "p"); }
function cellText(cell: Element): string {
  return directParagraphs(cell).map(p => paragraphText(Array.from(p.getElementsByTagNameNS(WORD_NS, "t")))).join(" ").replace(/\s+/g, " ").trim();
}
function readRows(table: Element): string[][] { return tableRows(table).map(row => tableCells(row).map(cellText)); }

function findDataTable(doc: Document, category: SkNonBatchCategory): Element | null {
  for (const table of Array.from(doc.getElementsByTagNameNS(WORD_NS, "tbl"))) {
    const rows = readRows(table);
    if (rows.length < 3 || !rows[0]) continue;
    const header = rows[0].join(" ").replace(/\s+/g, " ").toUpperCase();
    if (category === "instruktur" && header.includes("UNIT KOMPETENSI") && header.includes("INSTRUKTUR PENGGANTI")) return table;
    if (category === "produktivitas" && header.includes("NAMA INSTRUKTUR") && header.includes("MATERI") && header.includes("LAMA LATIHAN")) return table;
    if (category === "softskill" && header.includes("MATERI") && header.replace(/\s/g, "").includes("JUMLAHJP")) return table;
    if (category === "dudi" && header.includes("NAMA NARASUMBER") && header.includes("MATERI")) return table;
  }
  return null;
}

function extractMetadata(xml: string, id: string, fileName: string, category: SkNonBatchCategory): SkNonBatchRecord {
  const doc = parseXml(xml);
  const text = paragraphs(doc).map(paragraphText).filter(Boolean);
  const fullText = text.join("\n");
  const program = PROGRAMS.find(p => fullText.toLocaleLowerCase("id").includes(p.name.toLocaleLowerCase("id")));
  const number = fullText.match(/\bNOMOR\s*:?\s*(2\.14\/[0-9A-Z./-]+)/i)?.[1] ?? "";
  const dates = Array.from(fullText.matchAll(/Pada tanggal\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})/gi));
  const signatureDate = dates.at(-1)?.[1] ?? "";
  const table = findDataTable(doc, category);
  if (!program || !number || !signatureDate || !table) throw new Error("Identitas program, nomor SK, tanggal penetapan, atau tabel lampiran tidak ditemukan.");

  const data = readRows(table);
  const rows: SkNonBatchRow[] = data.slice(1, -1).map((row, i) => {
    const cells = [...row, "", "", "", "", ""].slice(0, 5);
    return category === "instruktur"
      ? { no: cells[0] || String(i + 1), nama: cells[1], pengganti: cells[2], unit: cells[3], jp: cells[4] }
      : { no: cells[0] || String(i + 1), nama: cells[1], jabatan: cells[2], materi: cells[3], jp: cells[4] };
  });
  const totalJP = data.at(-1)?.join(" ").match(/(\d+)\s*JP/i)?.[1] ?? "";
  const trainingLocation = fullText.match(/UPTD\s+Balai\s+Latihan\s+Kerja\s+Kabupaten\s+Aceh\s+Barat/i)?.[0] ?? "UPTD Balai Latihan Kerja Kabupaten Aceh Barat";
  let trainingStart = "", trainingEnd = "", activityPhrase = "";
  if (category === "instruktur") {
    const range = fullText.match(/dimulai pada tanggal\s+(.+?)\s+sampai dengan\s+(.+?)\s+bertempat/i);
    trainingStart = range?.[1]?.replace(/\s+/g, " ").trim() ?? "";
    trainingEnd = range?.[2]?.replace(/\s+/g, " ").trim() ?? "";
  } else {
    const activityText = text.find(value => /(?:Menunjuk dan mengangkat|Menetapkan dan mengangkat)/i.test(value) && /tanggal/i.test(value)) ?? fullText;
    if (category === "produktivitas") {
      activityPhrase = activityText.match(/pada tanggal\s+(\d{1,2}\s+[A-Za-z]+\s+20\d{2})/i)?.[1] ?? "";
    } else {
      activityPhrase = activityText.match(/pada tanggal\s+(.+?)\s+(?:di|bertempat di)\s+UPTD/i)?.[1]?.replace(/\s+/g, " ").trim() ?? "";
    }
  }
  return {
    id: category + "-" + program.id, category, program: program.id, programName: program.name, jurusan: program.jurusan,
    fileName, number, signatureDate, trainingStart, trainingEnd, activityPhrase, trainingLocation, totalJP, rows,
  };
}

function replaceCell(cell: Element, value: string): void {
  let ps = directParagraphs(cell);
  if (!ps.length) return;
  const parts = value.split(/\r?\n/);
  while (ps.length < parts.length) { cell.appendChild(ps[ps.length - 1].cloneNode(true)); ps = directParagraphs(cell); }
  while (ps.length > parts.length) { cell.removeChild(ps[ps.length - 1]); ps = directParagraphs(cell); }
  parts.forEach((part, i) => {
    const nodes = Array.from(ps[i].getElementsByTagNameNS(WORD_NS, "t"));
    if (!nodes.length) {
      const owner = ps[i].ownerDocument;
      if (!owner) return;
      const run = owner.createElementNS(WORD_NS, "w:r");
      const t = owner.createElementNS(WORD_NS, "w:t");
      t.textContent = part; run.appendChild(t); ps[i].appendChild(run);
    } else {
      nodes[0].textContent = part;
      nodes.slice(1).forEach(node => { node.textContent = ""; });
    }
  });
}
function resizeRows(table: Element, count: number): Element[] {
  let all = tableRows(table), rows = all.slice(1, -1);
  if (all.length < 3) throw new Error("Tabel data SK tidak lengkap.");
  while (rows.length > count) { const row = rows.pop(); if (row) table.removeChild(row); }
  while (rows.length < count) {
    all = tableRows(table);
    const clone = (rows.at(-1) ?? all[1]).cloneNode(true) as Element;
    table.insertBefore(clone, all.at(-1)!);
    rows.push(clone);
  }
  return rows;
}
function totalJP(rows: SkNonBatchRow[]): number {
  return rows.reduce((sum, row) => sum + (Number(String(row.jp ?? "").match(/\d+/)?.[0] ?? 0)), 0);
}
function updateTable(doc: Document, fields: SkNonBatchFields): void {
  const table = findDataTable(doc, fields.category);
  if (!table) throw new Error("Tabel lampiran untuk jenis SK ini tidak ditemukan.");
  resizeRows(table, fields.rows.length).forEach((row, i) => {
    const cells = tableCells(row), source = fields.rows[i];
    const values = fields.category === "instruktur"
      ? [String(i + 1), i === 0 ? fields.namaInstruktur : "", i === 0 ? fields.instrukturPengganti : "", source.unit ?? "", source.jp ?? ""]
      : [String(i + 1), source.nama ?? "", source.jabatan ?? "", source.materi ?? "", source.jp ?? ""];
    values.forEach((value, j) => { if (cells[j]) replaceCell(cells[j], value); });
  });
  const last = tableRows(table).at(-1)!;
  const cells = tableCells(last);
  cells.forEach((cell, i) => replaceCell(cell, i === 0 ? "JUMLAH" : i === cells.length - 1 ? totalJP(fields.rows) + " JP" : ""));
}
function escapeRegExp(value: string): string { return value.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&"); }
function replaceRange(nodes: Element[], start: number, end: number, replacement: string): void {
  let cursor = 0, first = -1, last = -1, startOffset = 0, endOffset = 0;
  for (let i = 0; i < nodes.length; i++) {
    const value = nodes[i].textContent ?? "", next = cursor + value.length;
    if (first < 0 && start >= cursor && start < next) { first = i; startOffset = start - cursor; }
    if (last < 0 && end > cursor && end <= next) { last = i; endOffset = end - cursor; break; }
    cursor = next;
  }
  if (first < 0 || last < 0) return;
  if (first === last) {
    const value = nodes[first].textContent ?? "";
    nodes[first].textContent = value.slice(0, startOffset) + replacement + value.slice(endOffset);
    return;
  }
  const a = nodes[first].textContent ?? "", b = nodes[last].textContent ?? "";
  nodes[first].textContent = a.slice(0, startOffset) + replacement;
  for (let i = first + 1; i < last; i++) nodes[i].textContent = "";
  nodes[last].textContent = b.slice(endOffset);
}
function replaceText(nodes: Element[], search: string, replacement: string, preserveCase = false): void {
  if (!search || !nodes.length) return;
  const source = paragraphText(nodes);
  const matches = Array.from(source.matchAll(new RegExp(escapeRegExp(search), "gi")));
  for (const match of matches.reverse()) {
    if (typeof match.index !== "number") continue;
    let value = replacement;
    if (preserveCase && match[0] === match[0].toUpperCase()) value = replacement.toUpperCase();
    else if (preserveCase && match[0] === match[0].toLowerCase()) value = replacement.toLowerCase();
    replaceRange(nodes, match.index, match.index + match[0].length, value);
  }
}
function updateXml(xml: string, record: SkNonBatchRecord, fields: SkNonBatchFields, total: string): string {
  const doc = parseXml(xml);
  for (const nodes of paragraphs(doc)) {
    replaceText(nodes, record.number, fields.nomorSk.trim());
    replaceText(nodes, record.signatureDate, fields.tanggalPenetapan.trim());
    replaceText(nodes, record.programName, fields.programName.trim(), true);
    replaceText(nodes, record.jurusan, fields.jurusan.trim(), true);
    replaceText(nodes, record.totalJP ? record.totalJP + " JP" : "", total);
    replaceText(nodes, record.trainingLocation, fields.lokasiPelatihan.trim(), true);
    if (record.category === "instruktur") {
      replaceText(nodes, record.trainingStart, fields.tanggalMulaiPelatihan.trim());
      replaceText(nodes, record.trainingEnd, fields.tanggalSelesaiPelatihan.trim());
    } else replaceText(nodes, record.activityPhrase, fields.tanggalPelaksanaan.trim());
  }
  return new XMLSerializer().serializeToString(doc);
}

export function getSkNonBatchCategoryLabel(category: SkNonBatchCategory): string {
  return ({ instruktur: "SK Instruktur", produktivitas: "SK Produktivitas", softskill: "SK Soft Skill", dudi: "SK DUDI / Industri" })[category];
}
export function getSkNonBatchTotalJP(rows: SkNonBatchRow[]): number { return totalJP(rows); }
export function createSkNonBatchFields(record: SkNonBatchRecord): SkNonBatchFields {
  return {
    id: record.id, category: record.category, program: record.program, programName: record.programName, jurusan: record.jurusan,
    nomorSk: record.number, tanggalPenetapan: record.signatureDate, tanggalPelaksanaan: record.activityPhrase,
    tanggalMulaiPelatihan: record.trainingStart, tanggalSelesaiPelatihan: record.trainingEnd,
    lokasiPelatihan: record.trainingLocation, namaInstruktur: record.rows[0]?.nama ?? "",
    instrukturPengganti: record.rows[0]?.pengganti ?? "", rows: record.rows.map(row => ({ ...row })),
  };
}
function summary(record: StoredRecord): SkNonBatchRecord { const { data: _data, ...rest } = record; return rest; }

export async function importSkNonBatchZip(file: File): Promise<SkNonBatchRecord[]> {
  const archive = await JSZip.loadAsync(file);
  const entries = Object.values(archive.files).filter(entry => !entry.dir && /\.docx$/i.test(entry.name));
  const records: StoredRecord[] = [];
  for (const entry of entries) {
    const folder = entry.name.split("/")[0]?.trim().toUpperCase() ?? "";
    const category = CATEGORY_FOLDERS[folder];
    if (!category) continue;
    try {
      const data = await entry.async("arraybuffer");
      const docZip = await JSZip.loadAsync(data);
      const docFile = docZip.file("word/document.xml");
      if (!docFile) throw new Error("Bagian utama dokumen Word tidak ditemukan.");
      const meta = extractMetadata(await docFile.async("string"), category + "-" + entry.name, entry.name, category);
      records.push({ ...meta, data });
    } catch (error) {
      throw new Error("Template " + entry.name.split("/").pop() + " gagal dibaca: " + (error instanceof Error ? error.message : "format tidak dikenali"));
    }
  }
  const categories: SkNonBatchCategory[] = ["instruktur", "produktivitas", "softskill", "dudi"];
  if (records.length !== 36 || categories.some(category => records.filter(record => record.category === category).length !== 9)) {
    throw new Error("ZIP harus berisi 36 dokumen, masing-masing 9 untuk SK Instruktur, Produktivitas, Soft Skill, dan DUDI. Terbaca " + records.length + " dokumen.");
  }
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite"), store = tx.objectStore(STORE_NAME);
      store.clear(); records.forEach(record => store.put(record));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Template gagal disimpan."));
      tx.onabort = () => reject(tx.error ?? new Error("Penyimpanan template dibatalkan."));
    });
  } finally { db.close(); }
  return records.map(summary).sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category) || a.programName.localeCompare(b.programName, "id"));
}
export async function loadSkNonBatchData(): Promise<SkNonBatchRecord[]> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve((request.result as StoredRecord[]).map(summary));
      request.onerror = () => reject(request.error ?? new Error("Daftar template gagal dibaca."));
    });
  } finally { db.close(); }
}
async function getTemplate(id: string): Promise<StoredRecord | null> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve((request.result as StoredRecord | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error("Template SK gagal dibaca."));
    });
  } finally { db.close(); }
}
export async function generateSkNonBatchDocx(fields: SkNonBatchFields): Promise<Blob> {
  const record = await getTemplate(fields.id);
  if (!record) throw new Error("Template tidak ditemukan. Impor ZIP SK Non Batch terlebih dahulu.");
  if (!fields.nomorSk.trim() || !fields.tanggalPenetapan.trim() || !fields.programName.trim() || !fields.jurusan.trim() || !fields.lokasiPelatihan.trim()) {
    throw new Error("Nomor SK, tanggal penetapan, kejuruan, program, dan lokasi wajib diisi.");
  }
  if (!fields.rows.length || totalJP(fields.rows) <= 0) throw new Error("Isi minimal satu baris data dan jumlah JP yang valid.");
  if (fields.category === "instruktur") {
    if (!fields.tanggalMulaiPelatihan.trim() || !fields.tanggalSelesaiPelatihan.trim() || !fields.namaInstruktur.trim()) {
      throw new Error("Nama instruktur serta tanggal mulai dan selesai pelatihan wajib diisi.");
    }
  } else if (!fields.tanggalPelaksanaan.trim()) throw new Error("Tanggal pelaksanaan wajib diisi.");

  const zip = await JSZip.loadAsync(record.data);
  const files = Object.values(zip.files).filter(entry => !entry.dir && /^word\/[^/]+\.xml$/i.test(entry.name));
  const total = totalJP(fields.rows) + " JP";
  for (const entry of files) {
    const updated = updateXml(await entry.async("string"), record, fields, total);
    if (entry.name === "word/document.xml") {
      const doc = parseXml(updated);
      updateTable(doc, fields);
      zip.file(entry.name, new XMLSerializer().serializeToString(doc));
    } else zip.file(entry.name, updated);
  }
  return zip.generateAsync({ type: "blob", mimeType: DOCX_MIME, compression: "DEFLATE", compressionOptions: { level: 6 } });
}
