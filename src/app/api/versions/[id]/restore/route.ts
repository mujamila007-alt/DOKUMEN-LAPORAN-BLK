import { eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, documents, documentVersions } from "@/db/schema";
import { toDocumentDTO } from "@/db/queries";
import { getContentStats } from "@/lib/document-types";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const versionRows = await db.select().from(documentVersions).where(eq(documentVersions.id, id)).limit(1);
    const version = versionRows[0];
    if (!version) return Response.json({ error: "Versi tidak ditemukan." }, { status: 404 });
    const documentRows = await db.select().from(documents).where(eq(documents.id, version.documentId)).limit(1);
    const current = documentRows[0];
    if (!current) return Response.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });

    const restored = await db.transaction(async (tx) => {
      await tx.insert(documentVersions).values({
        documentId: current.id,
        title: current.title,
        content: current.content,
        plainText: current.plainText,
        wordCount: current.wordCount,
        note: "Cadangan otomatis sebelum pemulihan",
      });
      const rows = await tx.update(documents).set({
        content: version.content,
        ...getContentStats(version.content),
        updatedAt: new Date(),
      }).where(eq(documents.id, current.id)).returning();
      await tx.insert(activities).values({
        documentId: current.id,
        action: "restored",
        detail: `Isi dokumen dipulihkan dari versi ${version.createdAt.toISOString()}.`,
      });
      return rows[0];
    });
    return Response.json({ document: toDocumentDTO(restored) });
  } catch (error) {
    console.error("Restore version failed", error);
    return Response.json({ error: "Versi gagal dipulihkan." }, { status: 500 });
  }
}
