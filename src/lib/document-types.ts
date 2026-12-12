export type DocumentContent = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: DocumentContent[];
};

export type DocumentStatus = "draft" | "review" | "final";

export type FolderDTO = {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
};

export type DocumentDTO = {
  id: string;
  folderId: string | null;
  title: string;
  documentNumber: string;
  summary: string;
  content: DocumentContent;
  plainText: string;
  category: string;
  status: DocumentStatus;
  reportDate: string;
  author: string;
  department: string;
  tags: string[];
  isFavorite: boolean;
  isArchived: boolean;
  pageSize: "A4" | "Letter";
  orientation: "portrait" | "landscape";
  wordCount: number;
  characterCount: number;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
};

export type VersionDTO = {
  id: string;
  documentId: string;
  title: string;
  content: DocumentContent;
  plainText: string;
  wordCount: number;
  note: string;
  createdAt: string;
};

export type ActivityDTO = {
  id: string;
  documentId: string | null;
  action: string;
  detail: string;
  createdAt: string;
};

export function extractText(content: DocumentContent): string {
  const parts: string[] = [];
  const walk = (node: DocumentContent) => {
    if (node.text) parts.push(node.text);
    if (node.type === "hardBreak") parts.push("\n");
    node.content?.forEach(walk);
    if (["paragraph", "heading", "listItem", "tableRow", "blockquote"].includes(node.type ?? "")) {
      parts.push("\n");
    }
  };
  walk(content);
  return parts.join("").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

export function getContentStats(content: DocumentContent) {
  const plainText = extractText(content);
  const words = plainText.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
  return {
    plainText,
    wordCount: words.length,
    characterCount: plainText.length,
  };
}

export const statusLabels: Record<DocumentStatus, string> = {
  draft: "Draf",
  review: "Ditinjau",
  final: "Final",
};

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("id-ID", options ?? {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function relativeDate(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.floor(diff / 60000));
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return formatDate(value);
}
