import { db } from "@/db";
import { folders } from "@/db/schema";
import { toFolderDTO } from "@/db/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db.select().from(folders).orderBy(folders.name);
  return Response.json({ folders: rows.map(toFolderDTO) });
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { name?: string; description?: string; color?: string };
    const name = body.name?.trim();
    if (!name) return Response.json({ error: "Nama folder wajib diisi." }, { status: 400 });
    const rows = await db.insert(folders).values({
      name: name.slice(0, 80),
      description: body.description?.trim().slice(0, 240) ?? "",
      color: /^#[0-9a-fA-F]{6}$/.test(body.color ?? "") ? body.color! : "#3157d5",
    }).returning();
    return Response.json({ folder: toFolderDTO(rows[0]) }, { status: 201 });
  } catch (error) {
    console.error("Create folder failed", error);
    return Response.json({ error: "Folder gagal dibuat." }, { status: 500 });
  }
}
