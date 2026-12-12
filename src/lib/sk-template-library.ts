"use client";

import JSZip from "jszip";

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const DATABASE_NAME = "lbm-sk-template-library";
const STORE_NAME = "templates";
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type SkInstructorEntry = {
  rowIndex: number;
  namaInstruktur: string;
  namaInstrukturPengganti?: string;
};

export type SkParticipantEntry = {
  rowIndex: number;
  namaPeserta: string;
  tempatTanggalLahir: string;
  jenisKelamin: string;
};

export type SkTemplateSummary = {
  id: string;
  name: string;
  fileName: string;
  nomorSk: string;
  tanggalSk: string;
  tanggalMulaiPelatihan: string;
  tanggalSelesaiPelatihan: string;
  batch: string;
  daftarInstruktur: SkInstructorEntry[];
  daftarPeserta: SkParticipantEntry[];
  namaPenanggungJawabKelas: string;
};

type StoredSkTemplate = SkTemplateSummary & {
  data: ArrayBuffer;
};

export type SkDocumentFields = {
  nomorSk: string;
  tanggalSk: string;
  tanggalMulaiPelatihan: string;
  tanggalSelesaiPelatihan: string;
  batch: string;
  daftarInstruktur: SkInstructorEntry[];
  daftarPeserta: SkParticipantEntry[];
  namaPenanggungJawabKelas: string;
};

function openTemplateDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("Penyimpanan lokal browser tidak tersedia."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Penyimpanan template gagal dibuka."));
  });
}

function parseWordXml(xml: string): Document {
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.getElementsByTagName("parsererror").length > 0) {
    throw new Error("Struktur dokumen Word tidak dapat dibaca.");
  }
  return parsed;
}

function getParagraphs(parsed: Document): Element[][] {
  return Array.from(parsed.getElementsByTagNameNS(WORD_NS, "p")).map((paragraph) =>
    Array.from(paragraph.getElementsByTagNameNS(WORD_NS, "t")),
  );
}

function getParagraphText(nodes: Element[]): string {
  return nodes.map((node) => node.textContent ?? "").join("");
}

function getCellText(cell: Element): string {
  return Array.from(cell.getElementsByTagNameNS(WORD_NS, "p"))
    .map((paragraph) => getParagraphText(Array.from(paragraph.getElementsByTagNameNS(WORD_NS, "t"))))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTableHeader(value: string): string {
  return value.replace(/\s+/g, " ").replace(/\s*\/\s*/g, "/").trim();
}

function getTableCells(row: Element): Element[] {
  return Array.from(row.children).filter((cell) => cell.localName === "tc");
}

function extractInstructorRows(parsed: Document): SkInstructorEntry[] {
  const tables = Array.from(parsed.getElementsByTagNameNS(WORD_NS, "tbl"));
  for (const table of tables) {
    const rows = Array.from(table.getElementsByTagNameNS(WORD_NS, "tr"));
    if (rows.length < 2) continue;
    const headerCells = getTableCells(rows[0]);
    const instructorColumn = headerCells.findIndex((cell) =>
      /^NAMA\s*\/?\s*INSTRUKTUR$/i.test(normalizeTableHeader(getCellText(cell))),
    );
    if (instructorColumn < 0) continue;
    const replacementColumn = headerCells.findIndex((cell) =>
      /^INSTRUKTUR\s+PENGGANTI$/i.test(normalizeTableHeader(getCellText(cell))),
    );

    const entries: SkInstructorEntry[] = [];
    for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
      const cells = getTableCells(rows[rowIndex]);
      const namaInstruktur = cells[instructorColumn] ? getCellText(cells[instructorColumn]) : "";
      if (!namaInstruktur || /^JUMLAH$/i.test(namaInstruktur)) continue;
      const entry: SkInstructorEntry = { rowIndex, namaInstruktur };
      if (replacementColumn >= 0) {
        entry.namaInstrukturPengganti = cells[replacementColumn]
          ? getCellText(cells[replacementColumn])
          : "";
      }
      entries.push(entry);
    }
    return entries;
  }
  return [];
}

function extractParticipantRows(parsed: Document): SkParticipantEntry[] {
  const tables = Array.from(parsed.getElementsByTagNameNS(WORD_NS, "tbl"));
  for (const table of tables) {
    const rows = Array.from(table.getElementsByTagNameNS(WORD_NS, "tr"));
    if (rows.length < 2) continue;
    const headerCells = getTableCells(rows[0]);
    const nameColumn = headerCells.findIndex((cell) =>
      /^NAMA\s+PESERTA$/i.test(normalizeTableHeader(getCellText(cell))),
    );
    const birthColumn = headerCells.findIndex((cell) =>
      /^TEMPAT\s*\/\s*TANGGAL\s+LAHIR$/i.test(normalizeTableHeader(getCellText(cell))),
    );
    const genderColumn = headerCells.findIndex((cell) =>
      /^JENIS\s+KELAMIN$/i.test(normalizeTableHeader(getCellText(cell))),
    );
    if (nameColumn < 0 || birthColumn < 0 || genderColumn < 0) continue;

    const entries: SkParticipantEntry[] = [];
    for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
      const cells = getTableCells(rows[rowIndex]);
      const namaPeserta = cells[nameColumn] ? getCellText(cells[nameColumn]) : "";
      if (!namaPeserta || /^JUMLAH$/i.test(namaPeserta)) continue;
      entries.push({
        rowIndex,
        namaPeserta,
        tempatTanggalLahir: cells[birthColumn] ? getCellText(cells[birthColumn]) : "",
        jenisKelamin: cells[genderColumn] ? getCellText(cells[genderColumn]) : "",
      });
    }
    return entries;
  }
  return [];
}

export function formatBatchLabel(value: string): string {
  const normalized = value.trim().replace(/\s+/g, " ");
  const match = normalized.match(/^(non\s+)?batch(?:\s+([ivxlcdm]+|\d+))?$/i);

  if (match) {
    const prefix = match[1] ? "Non Batch" : "Batch";
    const suffix = match[2]
      ? /^[ivxlcdm]+$/i.test(match[2]) ? match[2].toUpperCase() : match[2]
      : "";
    return suffix ? prefix + " " + suffix : prefix;
  }

  return normalized
    .toLocaleLowerCase("id-ID")
    .replace(/\b[a-z]/g, (letter) => letter.toLocaleUpperCase("id-ID"));
}

function formatBatchDocumentLabel(value: string): string {
  return formatBatchLabel(value)
    .replace(/^Non Batch\b/i, "NON BATCH")
    .replace(/^Batch\b/i, "BATCH");
}

function formatBatchBodyLabel(value: string): string {
  return formatBatchLabel(value)
    .replace(/^Non Batch\b/i, "Non batch")
    .replace(/^Batch\b/i, "batch");
}

function isDocumentHeading(text: string): boolean {
  const normalized = text.trim();
  const letters = normalized.match(/[A-Za-z]/g) ?? [];
  const allCaps = letters.length > 0 && letters.every((letter) => letter === letter.toUpperCase());
  return allCaps || /^(?:KEPUTUSAN KEPALA|TENTANG\b|PENYELENGGARAAN PELATIHAN VOKASI NASIONAL)\b/i.test(normalized);
}

function getTemplateName(fileName: string): string {
  return fileName
    .split("/")
    .pop()!
    .replace(/\.docx$/i, "")
    .replace(/^\d+[_\s.-]*/, "")
    .replace(/^SK\s+PENYELENGGARA\s*/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

function extractTemplateMetadata(xml: string, id: string, fileName: string): SkTemplateSummary {
  const parsed = parseWordXml(xml);
  const paragraphTexts = getParagraphs(parsed).map(getParagraphText);
  const fullText = paragraphTexts.join("\n");
  const numberMatch = fullText.match(/\bNOMOR\s+([0-9A-Z./-]+)/i);
  const dateMatch = fullText.match(/\bPada tanggal\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
  const trainingStartMatch = fullText.match(/Pelatihan\s+diselenggarakan\s+mulai\s+tanggal\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})\s+sampai\s+dengan/i);
  const trainingDateRangeMatch = fullText.match(/Pelatihan\s+diselenggarakan\s+mulai\s+tanggal\s+\d{1,2}\s+[A-Za-z]+\s+\d{4}\s+sampai\s+dengan\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
  if (!numberMatch?.[1] || !dateMatch?.[1]) {
    throw new Error("Nomor SK atau tanggal penetapan tidak ditemukan.");
  }

  const batchMatch = fullText.match(/\bNON\s+BATCH\b|\bBATCH(?:\s+\d+)?\b/i);

  return {
    id,
    name: getTemplateName(fileName),
    fileName,
    nomorSk: numberMatch[1],
    tanggalSk: dateMatch[1],
    tanggalMulaiPelatihan: trainingStartMatch?.[1] ?? "",
    tanggalSelesaiPelatihan: trainingDateRangeMatch?.[1] ?? "",
    batch: formatBatchLabel(batchMatch?.[0] ?? "Batch"),
    daftarInstruktur: extractInstructorRows(parsed),
    daftarPeserta: extractParticipantRows(parsed),
    namaPenanggungJawabKelas:
      fullText.match(/Menunjuk\s+Saudara\s+([^\n]+?)\s+sebagai\s+Penanggung\s+Jawab\s+Kelas/i)?.[1]?.trim() ?? "",
  };
}

export function dateTextToInput(value: string): string {
  const months: Record<string, string> = {
    januari: "01",
    februari: "02",
    maret: "03",
    april: "04",
    mei: "05",
    juni: "06",
    juli: "07",
    agustus: "08",
    september: "09",
    oktober: "10",
    november: "11",
    desember: "12",
  };
  const match = value.trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return "";
  const month = months[match[2].toLocaleLowerCase("id")];
  if (!month) return "";
  return match[3] + "-" + month + "-" + match[1].padStart(2, "0");
}

function formatIndonesianDate(value: string): string {
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
    throw new Error("Tanggal SK tidak valid.");
  }
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function escapeRegExp(value: string): string {
  return value.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
}

function setRunStyle(textNode: Element, propertyName: "i" | "b", enabled: boolean): void {
  let run: Element | null = textNode;
  while (run && run.localName !== "r") run = run.parentElement;
  if (!run?.ownerDocument) return;

  let properties = Array.from(run.children).find((child) => child.localName === "rPr");
  if (!properties) {
    properties = run.ownerDocument.createElementNS(WORD_NS, "w:rPr");
    run.insertBefore(properties, run.firstChild);
  }

  let property = Array.from(properties.children).find((child) => child.localName === propertyName);
  if (!property) {
    property = run.ownerDocument.createElementNS(WORD_NS, propertyName === "i" ? "w:i" : "w:b");
    const order = ["rStyle", "rFonts", "b", "bCs", "i", "iCs", "caps", "smallCaps", "strike", "dstrike", "outline", "shadow", "emboss", "imprint"];
    const propertyOrder = order.indexOf(propertyName);
    const followingProperty = Array.from(properties.children).find((child) => {
      const childOrder = order.indexOf(child.localName);
      return childOrder >= 0 && childOrder > propertyOrder;
    });
    if (followingProperty) properties.insertBefore(property, followingProperty);
    else properties.appendChild(property);
  }

  if (enabled) property.removeAttributeNS(WORD_NS, "val");
  else property.setAttributeNS(WORD_NS, "w:val", "0");
}

function styleNodeRange(
  nodes: Element[],
  index: number,
  startOffset: number,
  endOffset: number,
  propertyName: "i" | "b",
  enabled: boolean,
): void {
  const node = nodes[index];
  const value = node?.textContent ?? "";
  if (!node || startOffset < 0 || endOffset > value.length || startOffset >= endOffset) return;

  let run: Element | null = node;
  while (run && run.localName !== "r") run = run.parentElement;
  if (!run?.parentNode || !run.ownerDocument) {
    setRunStyle(node, propertyName, enabled);
    return;
  }

  const runTextNodes = Array.from(run.getElementsByTagNameNS(WORD_NS, "t"));
  const nonProperties = Array.from(run.children).filter((child) => child.localName !== "rPr");
  const canSplit = runTextNodes.length === 1 && runTextNodes[0] === node &&
    nonProperties.length === 1 && nonProperties[0] === node;

  if (!canSplit) {
    setRunStyle(node, propertyName, enabled);
    return;
  }

  const fragments = [
    { text: value.slice(0, startOffset), styled: false },
    { text: value.slice(startOffset, endOffset), styled: true },
    { text: value.slice(endOffset), styled: false },
  ].filter((fragment) => fragment.text.length > 0);

  const parent = run.parentNode;
  const replacementNodes: Element[] = [];
  for (const fragment of fragments) {
    const clonedRun = run.cloneNode(true) as Element;
    const clonedText = clonedRun.getElementsByTagNameNS(WORD_NS, "t")[0];
    clonedText.textContent = fragment.text;
    const xmlSpace = "http://www.w3.org/XML/1998/namespace";
    if (/^\s|\s$/.test(fragment.text)) clonedText.setAttributeNS(xmlSpace, "xml:space", "preserve");
    else clonedText.removeAttributeNS(xmlSpace, "space");
    if (fragment.styled) setRunStyle(clonedText, propertyName, enabled);
    parent.insertBefore(clonedRun, run);
    replacementNodes.push(clonedText);
  }

  parent.removeChild(run);
  nodes.splice(index, 1, ...replacementNodes);
}

function styleTextRange(
  nodes: Element[],
  start: number,
  end: number,
  propertyName: "i" | "b",
  enabled: boolean,
): void {
  const pieces: Array<{ index: number; startOffset: number; endOffset: number }> = [];
  let cursor = 0;

  for (let index = 0; index < nodes.length; index += 1) {
    const value = nodes[index].textContent ?? "";
    const next = cursor + value.length;
    const overlapStart = Math.max(start, cursor);
    const overlapEnd = Math.min(end, next);
    if (overlapEnd > overlapStart) {
      pieces.push({
        index,
        startOffset: overlapStart - cursor,
        endOffset: overlapEnd - cursor,
      });
    }
    cursor = next;
  }

  for (const piece of pieces.reverse()) {
    styleNodeRange(nodes, piece.index, piece.startOffset, piece.endOffset, propertyName, enabled);
  }
}

function italicizeTextRange(nodes: Element[], start: number, end: number): void {
  styleTextRange(nodes, start, end, "i", true);
}

function deItalicizeTextRange(nodes: Element[], start: number, end: number): void {
  styleTextRange(nodes, start, end, "i", false);
}

function boldTextRange(nodes: Element[], start: number, end: number): void {
  styleTextRange(nodes, start, end, "b", true);
}

function italicizeMatches(nodes: Element[], pattern: RegExp): void {
  if (nodes.length === 0) return;
  const source = getParagraphText(nodes);
  const globalPattern = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
  const matches = Array.from(source.matchAll(globalPattern));
  for (const match of matches.reverse()) {
    if (typeof match.index === "number") {
      italicizeTextRange(nodes, match.index, match.index + match[0].length);
    }
  }
}

function formatClassCoordinatorName(nodes: Element[]): void {
  const source = getParagraphText(nodes);
  const match = source.match(/Menunjuk\s+Saudara\s+(.+?)\s+sebagai\s+Penanggung\s+Jawab\s+Kelas/i);
  if (!match || typeof match.index !== "number") return;
  const nameStart = match.index + match[0].indexOf(match[1]);
  const nameEnd = nameStart + match[1].length;
  deItalicizeTextRange(nodes, nameStart, nameEnd);
  boldTextRange(nodes, nameStart, nameEnd);
}

function normalizeInstructorTableNameStyles(parsed: Document): void {
  const tables = Array.from(parsed.getElementsByTagNameNS(WORD_NS, "tbl"));
  for (const table of tables) {
    const rows = Array.from(table.getElementsByTagNameNS(WORD_NS, "tr"));
    if (rows.length < 2) continue;

    const headerCells = Array.from(rows[0].children).filter((cell) => cell.localName === "tc");
    const instructorColumns = headerCells
      .map((cell, index) => ({
        index,
        label: getCellText(cell).replace(/\s+/g, " ").trim(),
      }))
      .filter(({ label }) =>
        /^(?:NAMA(?:\s*\/?\s*INSTRUKTUR)?|INSTRUKTUR(?:\s+PENGGANTI)?)$/i.test(label),
      )
      .map(({ index }) => index);

    if (instructorColumns.length === 0) continue;

    for (const row of rows.slice(1)) {
      const cells = Array.from(row.children).filter((cell) => cell.localName === "tc");
      for (const columnIndex of instructorColumns) {
        const cell = cells[columnIndex];
        if (!cell) continue;
        const textNodes = Array.from(cell.getElementsByTagNameNS(WORD_NS, "t"));
        textNodes.forEach((textNode) => setRunStyle(textNode, "i", false));
      }
    }
  }
}

function replaceTextRange(nodes: Element[], start: number, end: number, replacement: string): void {
  let cursor = 0;
  let startIndex = -1;
  let endIndex = -1;
  let startOffset = 0;
  let endOffset = 0;

  for (let index = 0; index < nodes.length; index += 1) {
    const value = nodes[index].textContent ?? "";
    const next = cursor + value.length;

    if (startIndex === -1 && start >= cursor && start < next) {
      startIndex = index;
      startOffset = start - cursor;
    }
    if (endIndex === -1 && end > cursor && end <= next) {
      endIndex = index;
      endOffset = end - cursor;
      break;
    }
    cursor = next;
  }

  if (startIndex === -1 || endIndex === -1) return;

  if (startIndex === endIndex) {
    const value = nodes[startIndex].textContent ?? "";
    nodes[startIndex].textContent = value.slice(0, startOffset) + replacement + value.slice(endOffset);
    return;
  }

  const firstValue = nodes[startIndex].textContent ?? "";
  const lastValue = nodes[endIndex].textContent ?? "";
  nodes[startIndex].textContent = firstValue.slice(0, startOffset) + replacement;

  for (let index = startIndex + 1; index < endIndex; index += 1) {
    nodes[index].textContent = "";
  }

  nodes[endIndex].textContent = lastValue.slice(endOffset);
}

function replaceMatches(nodes: Element[], pattern: RegExp, replacement: string): void {
  if (nodes.length === 0) return;

  const source = getParagraphText(nodes);
  const globalPattern = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
  const matches = Array.from(source.matchAll(globalPattern));

  for (const match of matches.reverse()) {
    const start = match.index;
    if (typeof start !== "number") continue;
    replaceTextRange(nodes, start, start + match[0].length, replacement);
  }
}


function replaceCellText(cell: Element, replacement: string): void {
  const textNodes = Array.from(cell.getElementsByTagNameNS(WORD_NS, "t"));
  if (textNodes.length === 0) {
    if (!replacement) return;
    const paragraph = cell.getElementsByTagNameNS(WORD_NS, "p")[0];
    const ownerDocument = cell.ownerDocument;
    if (!paragraph || !ownerDocument) return;
    const run = ownerDocument.createElementNS(WORD_NS, "w:r");
    const textNode = ownerDocument.createElementNS(WORD_NS, "w:t");
    textNode.textContent = replacement;
    if (/^\s|\s$/.test(replacement)) {
      textNode.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
    }
    run.appendChild(textNode);
    paragraph.appendChild(run);
    return;
  }

  const currentLength = textNodes.reduce((length, node) => length + (node.textContent ?? "").length, 0);
  if (currentLength === 0) {
    textNodes[0].textContent = replacement;
    return;
  }
  replaceTextRange(textNodes, 0, currentLength, replacement);
}

function updateInstructorTable(parsed: Document, entries: SkInstructorEntry[]): void {
  if (entries.length === 0) return;
  const tables = Array.from(parsed.getElementsByTagNameNS(WORD_NS, "tbl"));
  for (const table of tables) {
    const rows = Array.from(table.getElementsByTagNameNS(WORD_NS, "tr"));
    if (rows.length < 2) continue;
    const headerCells = getTableCells(rows[0]);
    const instructorColumn = headerCells.findIndex((cell) =>
      /^NAMA\s*\/?\s*INSTRUKTUR$/i.test(normalizeTableHeader(getCellText(cell))),
    );
    if (instructorColumn < 0) continue;
    const replacementColumn = headerCells.findIndex((cell) =>
      /^INSTRUKTUR\s+PENGGANTI$/i.test(normalizeTableHeader(getCellText(cell))),
    );

    for (const entry of entries) {
      const cells = rows[entry.rowIndex] ? getTableCells(rows[entry.rowIndex]) : [];
      if (cells[instructorColumn]) replaceCellText(cells[instructorColumn], entry.namaInstruktur);
      if (replacementColumn >= 0 && entry.namaInstrukturPengganti !== undefined && cells[replacementColumn]) {
        replaceCellText(cells[replacementColumn], entry.namaInstrukturPengganti);
      }
    }
    return;
  }
}

function updateParticipantTable(parsed: Document, entries: SkParticipantEntry[]): void {
  if (entries.length === 0) return;
  const tables = Array.from(parsed.getElementsByTagNameNS(WORD_NS, "tbl"));
  for (const table of tables) {
    const rows = Array.from(table.getElementsByTagNameNS(WORD_NS, "tr"));
    if (rows.length < 2) continue;
    const headerCells = getTableCells(rows[0]);
    const nameColumn = headerCells.findIndex((cell) =>
      /^NAMA\s+PESERTA$/i.test(normalizeTableHeader(getCellText(cell))),
    );
    const birthColumn = headerCells.findIndex((cell) =>
      /^TEMPAT\s*\/\s*TANGGAL\s+LAHIR$/i.test(normalizeTableHeader(getCellText(cell))),
    );
    const genderColumn = headerCells.findIndex((cell) =>
      /^JENIS\s+KELAMIN$/i.test(normalizeTableHeader(getCellText(cell))),
    );
    if (nameColumn < 0 || birthColumn < 0 || genderColumn < 0) continue;

    for (const entry of entries) {
      const cells = rows[entry.rowIndex] ? getTableCells(rows[entry.rowIndex]) : [];
      if (cells[nameColumn]) replaceCellText(cells[nameColumn], entry.namaPeserta);
      if (cells[birthColumn]) replaceCellText(cells[birthColumn], entry.tempatTanggalLahir);
      if (cells[genderColumn]) replaceCellText(cells[genderColumn], entry.jenisKelamin);
    }
    return;
  }
}

async function inspectTemplate(data: ArrayBuffer, id: string, fileName: string): Promise<StoredSkTemplate> {
  const zip = await JSZip.loadAsync(data);
  const documentFile = zip.file("word/document.xml");
  if (!documentFile) throw new Error("Berkas bukan dokumen Word yang valid.");

  const xml = await documentFile.async("string");
  const metadata = extractTemplateMetadata(xml, id, fileName);
  return { ...metadata, data };
}

export async function importSkTemplateZip(file: File): Promise<SkTemplateSummary[]> {
  const archive = await JSZip.loadAsync(file);
  const entries = Object.values(archive.files).filter(
    (entry) => !entry.dir && /\.docx$/i.test(entry.name),
  );

  if (entries.length === 0) {
    throw new Error("ZIP tidak berisi dokumen SK berformat .docx.");
  }

  const records: StoredSkTemplate[] = [];
  for (const entry of entries) {
    try {
      const data = await entry.async("arraybuffer");
      records.push(await inspectTemplate(data, entry.name, entry.name));
    } catch (error) {
      const detail = error instanceof Error ? error.message : "format tidak dikenali";
      throw new Error("Template " + entry.name.split("/").pop() + " gagal dibaca: " + detail);
    }
  }

  const database = await openTemplateDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      // Merge imported templates so adding Non Batch files never deletes existing Batch templates.
      records.forEach((record) => store.put(record));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Template gagal disimpan."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Penyimpanan template dibatalkan."));
    });
  } finally {
    database.close();
  }

  return listSkTemplates();
}

export async function listSkTemplates(): Promise<SkTemplateSummary[]> {
  const database = await openTemplateDatabase();
  try {
    const records = await new Promise<StoredSkTemplate[]>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result as StoredSkTemplate[]);
      request.onerror = () => reject(request.error ?? new Error("Daftar template gagal dibaca."));
    });

    const refreshed: StoredSkTemplate[] = [];
    let needsSave = false;
    for (const record of records) {
      if (
        record.tanggalMulaiPelatihan !== undefined &&
        record.tanggalSelesaiPelatihan !== undefined &&
        record.daftarInstruktur !== undefined &&
        record.daftarPeserta !== undefined &&
        record.namaPenanggungJawabKelas !== undefined &&
        record.batch === formatBatchLabel(record.batch)
      ) {
        refreshed.push(record);
      } else {
        refreshed.push(await inspectTemplate(record.data, record.id, record.fileName));
        needsSave = true;
      }
    }

    if (needsSave) {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        refreshed.forEach((record) => store.put(record));
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error("Pembaruan metadata template gagal."));
        transaction.onabort = () => reject(transaction.error ?? new Error("Pembaruan metadata template dibatalkan."));
      });
    }

    return refreshed
      .map(({ data: _data, ...summary }) => summary)
      .sort((left, right) => left.name.localeCompare(right.name, "id"));
  } finally {
    database.close();
  }
}


export async function getSkTemplate(id: string): Promise<StoredSkTemplate | null> {
  const database = await openTemplateDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve((request.result as StoredSkTemplate | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error("Template SK gagal dibaca."));
    });
  } finally {
    database.close();
  }
}

export async function generateSkDocx(
  template: StoredSkTemplate,
  fields: SkDocumentFields,
): Promise<Blob> {
  const nomorSk = fields.nomorSk.trim();
  const batch = formatBatchLabel(fields.batch);
  const batchForDocument = formatBatchDocumentLabel(fields.batch);
  const namaPenanggungJawabKelas = fields.namaPenanggungJawabKelas.trim();

  if (
    !nomorSk ||
    !batch ||
    !fields.tanggalSk ||
    (template.tanggalMulaiPelatihan && !fields.tanggalMulaiPelatihan) ||
    (template.tanggalSelesaiPelatihan && !fields.tanggalSelesaiPelatihan) ||
    fields.daftarInstruktur.length !== template.daftarInstruktur.length ||
    fields.daftarPeserta.length !== template.daftarPeserta.length ||
    (template.namaPenanggungJawabKelas && !namaPenanggungJawabKelas)
  ) {
    throw new Error("Lengkapi data SK, tanggal pelatihan, serta pastikan daftar instruktur dan peserta tetap sesuai template.");
  }

  const zip = await JSZip.loadAsync(template.data);
  const xmlFiles = Object.values(zip.files).filter(
    (entry) => !entry.dir && /^word\/[^/]+\.xml$/i.test(entry.name),
  );

  for (const entry of xmlFiles) {
    const xml = await entry.async("string");
    const parsed = parseWordXml(xml);
    const paragraphs = getParagraphs(parsed);

    for (const nodes of paragraphs) {
      replaceMatches(nodes, new RegExp(escapeRegExp(template.nomorSk), "g"), nomorSk);
      replaceMatches(
        nodes,
        new RegExp("Pada tanggal\\s+" + escapeRegExp(template.tanggalSk), "gi"),
        "Pada tanggal " + formatIndonesianDate(fields.tanggalSk),
      );
      const paragraphText = getParagraphText(nodes);
      if (/Pelatihan\s+diselenggarakan\s+mulai\s+tanggal/i.test(paragraphText)) {
        if (template.tanggalMulaiPelatihan && fields.tanggalMulaiPelatihan) {
          replaceMatches(
            nodes,
            new RegExp(escapeRegExp(template.tanggalMulaiPelatihan), "gi"),
            formatIndonesianDate(fields.tanggalMulaiPelatihan),
          );
        }
        if (template.tanggalSelesaiPelatihan && fields.tanggalSelesaiPelatihan) {
          replaceMatches(
            nodes,
            new RegExp(escapeRegExp(template.tanggalSelesaiPelatihan), "gi"),
            formatIndonesianDate(fields.tanggalSelesaiPelatihan),
          );
        }
        italicizeMatches(nodes, /\b\d{1,2}\s+[A-Za-z]+\s+\d{4}\b/g);
      }
      if (/Menunjuk\s+Saudara\s+.+?\s+sebagai\s+Penanggung\s+Jawab\s+Kelas/i.test(paragraphText)) {
        if (template.namaPenanggungJawabKelas && namaPenanggungJawabKelas) {
          replaceMatches(
            nodes,
            new RegExp(escapeRegExp(template.namaPenanggungJawabKelas), "gi"),
            namaPenanggungJawabKelas.toLocaleLowerCase("id-ID"),
          );
        }
        formatClassCoordinatorName(nodes);
      }
      const batchReplacement = isDocumentHeading(paragraphText) ? batchForDocument : formatBatchBodyLabel(fields.batch);
      replaceMatches(nodes, new RegExp(escapeRegExp(template.batch), "gi"), batchReplacement);
    }

    if (entry.name.toLocaleLowerCase("en-US") === "word/document.xml") {
      updateInstructorTable(parsed, fields.daftarInstruktur);
      updateParticipantTable(parsed, fields.daftarPeserta);
    }
    normalizeInstructorTableNameStyles(parsed);
    zip.file(entry.name, new XMLSerializer().serializeToString(parsed));
  }

  return zip.generateAsync({ type: "blob", mimeType: DOCX_MIME });
}
