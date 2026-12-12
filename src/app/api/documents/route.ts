import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, documents } from "@/db/schema";
import { toDocumentDTO } from "@/db/queries";
import { getContentStats } from "@/lib/document-types";
import { getTemplate } from "@/lib/templates";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db.select().from(documents).orderBy(desc(documents.updatedAt));
  return Response.json({ documents: rows.map(toDocumentDTO) });
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { title?: string; templateId?: string; folderId?: string | null; duplicateId?: string };
    let source: typeof documents.$inferSelect | undefined;
    if (body.duplicateId) {
      const rows = await db.select().from(documents).where(eq(documents.id, body.duplicateId)).limit(1);
      source = rows[0];
      if (!source) return Response.json({ error: "Dokumen sumber tidak ditemukan." }, { status: 404 });
    }

    const template = getTemplate(body.templateId);
    const content = source?.content ?? template.content;
    const stats = getContentStats(content);
    const title = source ? `Salinan ${source.title}` : (body.title?.trim() || template.title);
    const count = await db.$count(documents);
    const number = `LAP/${new Date().getFullYear()}/${String(count + 1).padStart(3, "0")}`;
    const inserted = await db.insert(documents).values({
      title,
      content,
      ...stats,
      folderId: body.folderId !== undefined ? body.folderId : source?.folderId ?? null,
      documentNumber: number,
      summary: source?.summary ?? template.summary,
      category: source?.category ?? template.category,
      department: source?.department ?? template.department,
      tags: source ? [...source.tags, "salinan"] : template.tags,
      author: source?.author ?? "Administrator",
      status: "draft",
      reportDate: new Date().toISOString().slice(0, 10),
    }).returning();
    const created = inserted[0];
    await db.insert(activities).values({
      documentId: created.id,
      action: source ? "duplicated" : "created",
      detail: source ? `Dokumen dibuat sebagai salinan dari “${source.title}”.` : `Dokumen dibuat dari templat ${template.name}.`,
    });
    return Response.json({ document: toDocumentDTO(created) }, { status: 201 });
  } catch (error) {
    console.error("Create document failed", error);
    return Response.json({ error: "Dokumen gagal dibuat. Periksa data dan coba lagi." }, { status: 500 });
  }
}
