"use client";

import JSZip from "jszip";

const MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const XML_NS = "http://www.w3.org/XML/1998/namespace";
const DATABASE_NAME = "lbm-daftar-hadir-instruktur";
const STORE_NAME = "workbooks";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const DAY_ROWS = [25, 27, 29, 31, 33, 35] as const;

export type AttendanceSession = { instructor: string; schedule: string; unitCode: string };
export type AttendanceDay = {
  day: string; date: string; totalJP: string; signature: string;
  sessions: [AttendanceSession, AttendanceSession];
};
export type AttendanceSheetSummary = {
  name: string; weekNumber: number; weekLabel: string; dateRange: string; totalJP: string;
};
export type AttendanceWorkbookSummary = {
  id: string; fileName: string; programName: string; sheets: AttendanceSheetSummary[];
};
export type AttendanceFields = {
  workbookId: string; sheetName: string; programName: string;
  jurusan: string; subKejuruan: string; tanggalPelaksanaan: string;
  mingguKe: string; jumlahJP: string; bulan: string; days: AttendanceDay[];
  preparedBy: string; preparedPosition: string;
  checkedBy: string; checkedPosition: string;
  approvedBy: string; approvedPosition: string;
  preparedNip: string; checkedNip: string; approvedNip: string;
};
type StoredWorkbook = AttendanceWorkbookSummary & { data: ArrayBuffer };
type WorkbookSheetInfo = { name: string; path: string };
type ParsedSheet = { info: WorkbookSheetInfo; doc: Document; strings: string[] };

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("Penyimpanan lokal browser tidak tersedia."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Pustaka daftar hadir gagal dibuka."));
  });
}
function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Struktur file Excel tidak dapat dibaca.");
  return doc;
}
function textContent(node: Element | null): string {
  return node ? Array.from(node.getElementsByTagNameNS(MAIN_NS, "t")).map(item => item.textContent ?? "").join("") : "";
}
function normalizeTarget(target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const parts = ("xl/" + target).split("/");
  const result: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") result.pop();
    else result.push(part);
  }
  return result.join("/");
}
async function getWorkbookSheets(zip: JSZip): Promise<WorkbookSheetInfo[]> {
  const workbookFile = zip.file("xl/workbook.xml");
  const relsFile = zip.file("xl/_rels/workbook.xml.rels");
  if (!workbookFile || !relsFile) throw new Error("Struktur workbook Excel tidak lengkap.");
  const workbook = parseXml(await workbookFile.async("string"));
  const rels = parseXml(await relsFile.async("string"));
  const targets = new Map<string, string>();
  for (const rel of Array.from(rels.getElementsByTagNameNS(PACKAGE_REL_NS, "Relationship"))) {
    const id = rel.getAttribute("Id"), target = rel.getAttribute("Target");
    if (id && target) targets.set(id, normalizeTarget(target));
  }
  return Array.from(workbook.getElementsByTagNameNS(MAIN_NS, "sheet")).map(sheet => {
    const name = sheet.getAttribute("name") ?? "";
    const id = sheet.getAttributeNS(REL_NS, "id") || sheet.getAttribute("r:id") || "";
    const path = targets.get(id);
    if (!name || !path) throw new Error("Nama atau lokasi lembar kerja Excel tidak ditemukan.");
    return { name, path };
  });
}
async function getSharedStrings(zip: JSZip): Promise<string[]> {
  const file = zip.file("xl/sharedStrings.xml");
  if (!file) return [];
  const doc = parseXml(await file.async("string"));
  return Array.from(doc.getElementsByTagNameNS(MAIN_NS, "si")).map(si =>
    Array.from(si.getElementsByTagNameNS(MAIN_NS, "t")).map(t => t.textContent ?? "").join("")
  );
}
function findCell(doc: Document, ref: string): Element | null {
  return Array.from(doc.getElementsByTagNameNS(MAIN_NS, "c")).find(cell => cell.getAttribute("r") === ref) ?? null;
}
function getCellValue(doc: Document, ref: string, strings: string[]): string {
  const cell = findCell(doc, ref);
  if (!cell) return "";
  const type = cell.getAttribute("t");
  if (type === "inlineStr") return textContent(cell.getElementsByTagNameNS(MAIN_NS, "is")[0] ?? null);
  const value = cell.getElementsByTagNameNS(MAIN_NS, "v")[0]?.textContent ?? "";
  if (type === "s") return strings[Number(value)] ?? "";
  return value;
}
function stripColon(value: string): string { return value.replace(/^\s*:\s*/, "").trim(); }
function mergeRefs(doc: Document): string[] {
  return Array.from(doc.getElementsByTagNameNS(MAIN_NS, "mergeCell")).map(node => node.getAttribute("ref") ?? "");
}
function isMerged(doc: Document, ref: string): boolean { return mergeRefs(doc).includes(ref); }
function parseWeekNumber(value: string, name: string): number {
  return Number(value.match(/\d+/)?.[0] ?? name.match(/\d+/)?.[0] ?? 0);
}
async function parseWorkbook(data: ArrayBuffer, fileName: string): Promise<StoredWorkbook> {
  const zip = await JSZip.loadAsync(data);
  const infos = await getWorkbookSheets(zip);
  const strings = await getSharedStrings(zip);
  if (!infos.length) throw new Error("Workbook tidak memiliki lembar kerja.");
  const sheets: AttendanceSheetSummary[] = [];
  let programName = "";
  for (const info of infos) {
    const file = zip.file(info.path);
    if (!file) throw new Error("Lembar kerja " + info.name + " tidak ditemukan.");
    const doc = parseXml(await file.async("string"));
    const currentProgram = stripColon(getCellValue(doc, "E16", strings));
    if (!programName && currentProgram) programName = currentProgram;
    const weekLabel = stripColon(getCellValue(doc, "E18", strings));
    sheets.push({
      name: info.name,
      weekNumber: parseWeekNumber(weekLabel, info.name),
      weekLabel,
      dateRange: stripColon(getCellValue(doc, "E17", strings)),
      totalJP: stripColon(getCellValue(doc, "E19", strings)),
    });
  }
  if (!programName) throw new Error("Nama program tidak ditemukan pada sel E16.");
  const id = "attendance-" + fileName.toLocaleLowerCase("id").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").replace(/-xlsx$/, "");
  sheets.sort((a, b) => a.weekNumber - b.weekNumber || a.name.localeCompare(b.name, "id"));
  return { id, fileName, programName, sheets, data };
}
function summary(record: StoredWorkbook): AttendanceWorkbookSummary {
  const { data: _data, ...result } = record;
  return result;
}
async function readSheet(zip: JSZip, info: WorkbookSheetInfo): Promise<ParsedSheet> {
  const file = zip.file(info.path);
  if (!file) throw new Error("Lembar kerja " + info.name + " tidak ditemukan.");
  return { info, doc: parseXml(await file.async("string")), strings: await getSharedStrings(zip) };
}
function readSession(doc: Document, strings: string[], row: number): AttendanceSession {
  return {
    instructor: getCellValue(doc, "C" + row, strings),
    schedule: getCellValue(doc, "I" + row, strings),
    unitCode: getCellValue(doc, "L" + row, strings),
  };
}
function readAttendanceFields(parsed: ParsedSheet, workbookId: string): AttendanceFields {
  const { doc, strings, info } = parsed;
  const days: AttendanceDay[] = DAY_ROWS.map(row => {
    const secondRow = row + 1;
    const mergedName = isMerged(doc, "C" + row + ":C" + secondRow);
    const mergedCode = isMerged(doc, "L" + row + ":N" + secondRow);
    const first = readSession(doc, strings, row);
    const second = readSession(doc, strings, secondRow);
    if (mergedName) second.instructor = first.instructor;
    if (mergedCode) second.unitCode = first.unitCode;
    return {
      day: getCellValue(doc, "D" + row, strings),
      date: getCellValue(doc, "F" + row, strings),
      totalJP: getCellValue(doc, "O" + row, strings),
      signature: getCellValue(doc, "Q" + row, strings),
      sessions: [first, second],
    };
  });
  return {
    workbookId, sheetName: info.name,
    programName: stripColon(getCellValue(doc, "E16", strings)),
    jurusan: stripColon(getCellValue(doc, "E15", strings)),
    subKejuruan: stripColon(getCellValue(doc, "E16", strings)),
    tanggalPelaksanaan: stripColon(getCellValue(doc, "E17", strings)),
    mingguKe: stripColon(getCellValue(doc, "E18", strings)),
    jumlahJP: stripColon(getCellValue(doc, "E19", strings)),
    bulan: stripColon(getCellValue(doc, "E20", strings)),
    days,
    preparedBy: getCellValue(doc, "E50", strings),
    preparedPosition: getCellValue(doc, "E46", strings),
    checkedBy: getCellValue(doc, "I50", strings),
    checkedPosition: getCellValue(doc, "I46", strings),
    approvedBy: getCellValue(doc, "M50", strings),
    approvedPosition: getCellValue(doc, "M46", strings),
    preparedNip: getCellValue(doc, "E51", strings),
    checkedNip: getCellValue(doc, "I51", strings),
    approvedNip: getCellValue(doc, "M51", strings),
  };
}
export async function importAttendanceZip(file: File): Promise<AttendanceWorkbookSummary[]> {
  const archive = await JSZip.loadAsync(file);
  const entries = Object.values(archive.files).filter(entry => !entry.dir && /\.xlsx$/i.test(entry.name));
  if (entries.length !== 4) throw new Error("ZIP harus berisi 4 file Excel: Menjahit Pakaian Sesuai Style, Penata Rambut Junior, Peracikan Minuman Kopi I, dan Peracikan Minuman Kopi II. Ditemukan " + entries.length + " file.");
  const records: StoredWorkbook[] = [];
  for (const entry of entries) {
    const data = await entry.async("arraybuffer");
    try {
      records.push(await parseWorkbook(data, entry.name.split("/").pop() ?? entry.name));
    } catch (error) {
      throw new Error("Template " + entry.name.split("/").pop() + " gagal dibaca: " + (error instanceof Error ? error.message : "format tidak dikenali"));
    }
  }
  const required = ["MENJAHIT PAKAIAN SESUAI STYLE", "PENATA RAMBUT JUNIOR", "PERACIKAN MUNUMAN KOPI I", "PERACIKAN MUNUMAN KOPI II"];
  const normalized = records.map(record => record.programName.toLocaleUpperCase("id"));
  if (required.some(name => !normalized.some(value => value.includes(name))) || new Set(records.map(record => record.id)).size !== 4) {
    throw new Error("Empat program pada ZIP tidak sesuai dengan pustaka Daftar Hadir Instruktur.");
  }
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite"), store = tx.objectStore(STORE_NAME);
      store.clear();
      records.forEach(record => store.put(record));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Template gagal disimpan."));
      tx.onabort = () => reject(tx.error ?? new Error("Penyimpanan template dibatalkan."));
    });
  } finally { db.close(); }
  return records.map(summary).sort((a, b) => a.programName.localeCompare(b.programName, "id"));
}
export async function loadAttendanceWorkbooks(): Promise<AttendanceWorkbookSummary[]> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve((request.result as StoredWorkbook[]).map(summary).sort((a, b) => a.programName.localeCompare(b.programName, "id")));
      request.onerror = () => reject(request.error ?? new Error("Daftar template gagal dibaca."));
    });
  } finally { db.close(); }
}
async function getStoredWorkbook(id: string): Promise<StoredWorkbook | null> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve((request.result as StoredWorkbook | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error("Workbook gagal dibaca."));
    });
  } finally { db.close(); }
}
export async function loadAttendanceFields(workbookId: string, sheetName: string): Promise<AttendanceFields> {
  const record = await getStoredWorkbook(workbookId);
  if (!record) throw new Error("Template tidak ditemukan. Impor ZIP Daftar Hadir Instruktur terlebih dahulu.");
  const zip = await JSZip.loadAsync(record.data);
  const info = (await getWorkbookSheets(zip)).find(item => item.name === sheetName);
  if (!info) throw new Error("Minggu pelaksanaan tidak ditemukan dalam workbook.");
  return readAttendanceFields(await readSheet(zip, info), workbookId);
}
function setCellText(doc: Document, ref: string, value: string): void {
  const cell = findCell(doc, ref);
  if (!cell) throw new Error("Sel " + ref + " tidak ditemukan pada template.");
  while (cell.firstChild) cell.removeChild(cell.firstChild);
  cell.removeAttribute("t");
  if (!value) return;
  cell.setAttribute("t", "inlineStr");
  const inline = doc.createElementNS(MAIN_NS, "is");
  const text = doc.createElementNS(MAIN_NS, "t");
  text.setAttributeNS(XML_NS, "xml:space", "preserve");
  text.textContent = value;
  inline.appendChild(text);
  cell.appendChild(inline);
}
function updateAttendanceMerges(doc: Document, days: AttendanceDay[]): void {
  const mergeCells = doc.getElementsByTagNameNS(MAIN_NS, "mergeCells")[0];
  if (!mergeCells) throw new Error("Struktur penggabungan sel pada template tidak ditemukan.");
  for (const merge of Array.from(mergeCells.getElementsByTagNameNS(MAIN_NS, "mergeCell"))) {
    const ref = merge.getAttribute("ref") ?? "";
    const isNameMerge = /^C\d+:C\d+$/.test(ref) && (() => { const row = Number(ref.match(/\d+/)?.[0] ?? 0); return row >= 25 && row <= 36; })();
    const isCodeMerge = /^L\d+:N\d+$/.test(ref) && (() => { const row = Number(ref.match(/\d+/)?.[0] ?? 0); return row >= 25 && row <= 36; })();
    if (isNameMerge || isCodeMerge) mergeCells.removeChild(merge);
  }
  days.forEach((day, index) => {
    const firstRow = DAY_ROWS[index], secondRow = firstRow + 1;
    if (day.sessions[0].instructor === day.sessions[1].instructor) {
      const merge = doc.createElementNS(MAIN_NS, "mergeCell");
      merge.setAttribute("ref", "C" + firstRow + ":C" + secondRow);
      mergeCells.appendChild(merge);
    }
    if (day.sessions[0].unitCode === day.sessions[1].unitCode) {
      const merge = doc.createElementNS(MAIN_NS, "mergeCell");
      merge.setAttribute("ref", "L" + firstRow + ":N" + secondRow);
      mergeCells.appendChild(merge);
    } else {
      for (const row of [firstRow, secondRow]) {
        const merge = doc.createElementNS(MAIN_NS, "mergeCell");
        merge.setAttribute("ref", "L" + row + ":N" + row);
        mergeCells.appendChild(merge);
      }
    }
  });
  mergeCells.setAttribute("count", String(mergeCells.children.length));
}
function updateWorksheet(doc: Document, fields: AttendanceFields): void {
  setCellText(doc, "E15", ": " + fields.jurusan.trim());
  setCellText(doc, "E16", ": " + fields.subKejuruan.trim());
  setCellText(doc, "E17", ": " + fields.tanggalPelaksanaan.trim());
  setCellText(doc, "E18", ": " + fields.mingguKe.trim());
  setCellText(doc, "E19", ": " + fields.jumlahJP.trim());
  setCellText(doc, "E20", ": " + fields.bulan.trim());
  setCellText(doc, "O37", fields.jumlahJP.trim());
  fields.days.forEach((day, index) => {
    const firstRow = DAY_ROWS[index], secondRow = firstRow + 1;
    setCellText(doc, "D" + firstRow, day.day.trim());
    setCellText(doc, "F" + firstRow, day.date.trim());
    setCellText(doc, "O" + firstRow, day.totalJP.trim());
    setCellText(doc, "Q" + firstRow, day.signature.trim());
    setCellText(doc, "C" + firstRow, day.sessions[0].instructor.trim());
    setCellText(doc, "C" + secondRow, day.sessions[0].instructor === day.sessions[1].instructor ? "" : day.sessions[1].instructor.trim());
    setCellText(doc, "I" + firstRow, day.sessions[0].schedule.trim());
    setCellText(doc, "I" + secondRow, day.sessions[1].schedule.trim());
    setCellText(doc, "L" + firstRow, day.sessions[0].unitCode.trim());
    setCellText(doc, "L" + secondRow, day.sessions[0].unitCode === day.sessions[1].unitCode ? "" : day.sessions[1].unitCode.trim());
  });
  setCellText(doc, "E46", fields.preparedPosition.trim());
  setCellText(doc, "I46", fields.checkedPosition.trim());
  setCellText(doc, "M46", fields.approvedPosition.trim());
  setCellText(doc, "E50", fields.preparedBy.trim());
  setCellText(doc, "I50", fields.checkedBy.trim());
  setCellText(doc, "M50", fields.approvedBy.trim());
  setCellText(doc, "E51", fields.preparedNip.trim());
  setCellText(doc, "I51", fields.checkedNip.trim());
  setCellText(doc, "M51", fields.approvedNip.trim());
  updateAttendanceMerges(doc, fields.days);
}
async function createUpdatedWorkbook(record: StoredWorkbook, fields: AttendanceFields): Promise<JSZip> {
  const zip = await JSZip.loadAsync(record.data);
  const info = (await getWorkbookSheets(zip)).find(item => item.name === fields.sheetName);
  if (!info) throw new Error("Minggu pelaksanaan tidak ditemukan.");
  const file = zip.file(info.path);
  if (!file) throw new Error("Lembar kerja Excel tidak dapat dibuka.");
  const doc = parseXml(await file.async("string"));
  updateWorksheet(doc, fields);
  zip.file(info.path, new XMLSerializer().serializeToString(doc));
  return zip;
}
export async function saveAttendanceFields(fields: AttendanceFields): Promise<AttendanceWorkbookSummary[]> {
  const record = await getStoredWorkbook(fields.workbookId);
  if (!record) throw new Error("Template tidak ditemukan.");
  const zip = await createUpdatedWorkbook(record, fields);
  const data = await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
  const updated = await parseWorkbook(data, record.fileName);
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(updated);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Perubahan gagal disimpan."));
      tx.onabort = () => reject(tx.error ?? new Error("Penyimpanan perubahan dibatalkan."));
    });
  } finally { db.close(); }
  return loadAttendanceWorkbooks();
}
export async function generateAttendanceWorkbook(fields: AttendanceFields): Promise<Blob> {
  const record = await getStoredWorkbook(fields.workbookId);
  if (!record) throw new Error("Template tidak ditemukan.");
  const zip = await createUpdatedWorkbook(record, fields);
  return zip.generateAsync({ type: "blob", mimeType: XLSX_MIME, compression: "DEFLATE", compressionOptions: { level: 6 } });
}
