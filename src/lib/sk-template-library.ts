"use client";

import JSZip from "jszip";

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const DATABASE_NAME = "lbm-sk-template-library";
const STORE_NAME = "templates";
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type SkTemplateSummary = {
  id: string;
  name: string;
  fileName: string;
  nomorSk: string;
  tanggalSk: string;
  batch: string;
  namaIndustri: string;
};

type StoredSkTemplate = SkTemplateSummary & {
  data: ArrayBuffer;
};

export type SkDocumentFields = {
  nomorSk: string;
  tanggalSk: string;
  batch: string;
  namaIndustri: string;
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
  const industryText = paragraphTexts.find((value) =>
    /^(?:Materi\s+)?Industri$/i.test(value.trim()),
  );

  if (!numberMatch?.[1] || !dateMatch?.[1] || !industryText) {
    throw new Error("Nomor SK, tanggal penetapan, atau kolom industri tidak ditemukan.");
  }

  const batchMatch = fullText.match(/\bNON\s+BATCH\b|\bBATCH(?:\s+\d+)?\b/i);

  return {
    id,
    name: getTemplateName(fileName),
    fileName,
    nomorSk: numberMatch[1],
    tanggalSk: dateMatch[1],
    batch: batchMatch?.[0] ?? "BATCH",
    namaIndustri: industryText.trim(),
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

function replaceIndustryParagraph(nodes: Element[], originalIndustry: string, replacement: string): void {
  const source = getParagraphText(nodes);
  if (source.trim() !== originalIndustry) return;

  const leading = source.length - source.trimStart().length;
  const trailing = source.length - source.trimEnd().length;
  replaceTextRange(nodes, leading, source.length - trailing, replacement);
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

  return records
    .map(({ data: _data, ...summary }) => summary)
    .sort((left, right) => left.name.localeCompare(right.name, "id"));
}

export async function listSkTemplates(): Promise<SkTemplateSummary[]> {
  const database = await openTemplateDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => {
        const records = request.result as StoredSkTemplate[];
        resolve(
          records
            .map(({ data: _data, ...summary }) => summary)
            .sort((left, right) => left.name.localeCompare(right.name, "id")),
        );
      };
      request.onerror = () => reject(request.error ?? new Error("Daftar template gagal dibaca."));
    });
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
  const batch = fields.batch.trim();
  const namaIndustri = fields.namaIndustri.trim();

  if (!nomorSk || !batch || !namaIndustri || !fields.tanggalSk) {
    throw new Error("Tanggal, nomor SK, batch, dan nama industri wajib diisi.");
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
      replaceMatches(nodes, new RegExp(escapeRegExp(template.batch), "gi"), batch);
      replaceIndustryParagraph(nodes, template.namaIndustri, namaIndustri);
    }

    zip.file(entry.name, new XMLSerializer().serializeToString(parsed));
  }

  return zip.generateAsync({ type: "blob", mimeType: DOCX_MIME });
}
