import { notFound } from "next/navigation";
import { DocumentEditor } from "@/components/editor/document-editor";
import { getDocumentDetails } from "@/db/queries";

export const dynamic = "force-dynamic";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const details = await getDocumentDetails(id);
  if (!details) notFound();
  return <DocumentEditor initialDocument={details.document} folders={details.folders} initialVersions={details.versions} />;
}
