import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, documents, documentVersions } from "@/db/schema";
import { toVersionDTO } from "@/db/queries";
import { getContentStats, type DocumentContent } from "@/lib/document-types";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const rows = await db.select().from(documentVersions).where(eq(documentVersions.documentId, id)).orderBy(desc(documentVersions.createdAt)).limit(30);
  return Response.json({ versions: rows.map(toVersionDTO) });
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const body = await request.json() as { title?: string; content?: DocumentContent; note?: string };
    if (!body.content || !body.title) return Response.json({ error: "Isi versi belum lengkap." }, { status: 400 });
    const stats = getContentStats(body.content);
    const rows = await db.insert(documentVersions).values({
      documentId: id,
      title: body.title,
      content: body.content,
      note: body.note?.trim().slice(0, 240) || "Snapshot manual",
      ...stats,
    }).returning();
    await db.update(documents).set({ content: body.content, ...stats, title: body.title, updatedAt: new Date() }).where(eq(documents.id, id));
    await db.insert(activities).values({ documentId: id, action: "version", detail: `Versi disimpan: ${rows[0].note}.` });
    return Response.json({ version: toVersionDTO(rows[0]) }, { status: 201 });
  } catch (error) {
    console.error("Create version failed", error);
    return Response.json({ error: "Versi gagal disimpan." }, { status: 500 });
  }
}
