import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, documents, documentVersions, folders, type ActivityRow, type DocumentRow, type FolderRow, type VersionRow } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import type { ActivityDTO, DocumentDTO, DocumentStatus, FolderDTO, VersionDTO } from "@/lib/document-types";

export function toDocumentDTO(row: DocumentRow): DocumentDTO {
  return {
    ...row,
    status: row.status as DocumentStatus,
    pageSize: row.pageSize === "Letter" ? "Letter" : "A4",
    orientation: row.orientation === "landscape" ? "landscape" : "portrait",
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    lastOpenedAt: row.lastOpenedAt.toISOString(),
  };
}

export function toFolderDTO(row: FolderRow): FolderDTO {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

export function toVersionDTO(row: VersionRow): VersionDTO {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

export function toActivityDTO(row: ActivityRow): ActivityDTO {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

export async function getWorkspace() {
  await ensureSeed();
  const [documentRows, folderRows, activityRows] = await Promise.all([
    db.select().from(documents).orderBy(desc(documents.updatedAt)),
    db.select().from(folders).orderBy(folders.name),
    db.select().from(activities).orderBy(desc(activities.createdAt)).limit(12),
  ]);
  return {
    documents: documentRows.map(toDocumentDTO),
    folders: folderRows.map(toFolderDTO),
    activities: activityRows.map(toActivityDTO),
  };
}

export async function getDocumentDetails(id: string) {
  await ensureSeed();
  const rows = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!rows[0]) return null;
  const [folderRows, versionRows] = await Promise.all([
    db.select().from(folders).orderBy(folders.name),
    db.select().from(documentVersions).where(eq(documentVersions.documentId, id)).orderBy(desc(documentVersions.createdAt)).limit(30),
  ]);
  await db.update(documents).set({ lastOpenedAt: new Date() }).where(eq(documents.id, id));
  return {
    document: toDocumentDTO(rows[0]),
    folders: folderRows.map(toFolderDTO),
    versions: versionRows.map(toVersionDTO),
  };
}
