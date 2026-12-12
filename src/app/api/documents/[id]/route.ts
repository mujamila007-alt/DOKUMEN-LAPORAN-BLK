import { eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, documents } from "@/db/schema";
import { toDocumentDTO } from "@/db/queries";
import { getContentStats, type DocumentContent } from "@/lib/document-types";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const rows = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!rows[0]) return Response.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
  return Response.json({ document: toDocumentDTO(rows[0]) });
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const body = await request.json() as Record<string, unknown>;
    const updates: Partial<typeof documents.$inferInsert> = { updatedAt: new Date() };
    const stringFields = ["title", "documentNumber", "summary", "category", "status", "reportDate", "author", "department", "pageSize", "orientation", "folderId"] as const;
    for (const field of stringFields) {
      if (typeof body[field] === "string") updates[field] = body[field] as string;
    }
    if (body.folderId === null) updates.folderId = null;
    for (const field of ["isFavorite", "isArchived"] as const) {
      if (typeof body[field] === "boolean") updates[field] = body[field] as boolean;
    }
    if (Array.isArray(body.tags)) updates.tags = body.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 12);
    if (body.content && typeof body.content === "object") {
      const content = body.content as DocumentContent;
      updates.content = content;
      Object.assign(updates, getContentStats(content));
    }
    const rows = await db.update(documents).set(updates).where(eq(documents.id, id)).returning();
    if (!rows[0]) return Response.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
    if (typeof body.activityMessage === "string" && body.activityMessage.trim()) {
      await db.insert(activities).values({ documentId: id, action: "updated", detail: body.activityMessage.trim().slice(0, 300) });
    }
    return Response.json({ document: toDocumentDTO(rows[0]) });
  } catch (error) {
    console.error("Update document failed", error);
    return Response.json({ error: "Perubahan gagal disimpan." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  const rows = await db.delete(documents).where(eq(documents.id, id)).returning({ id: documents.id });
  if (!rows[0]) return Response.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
  return Response.json({ ok: true });
}
