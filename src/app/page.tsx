import { Workspace } from "@/components/workspace";
import { getWorkspace } from "@/db/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { documents, folders, activities } = await getWorkspace();
  return <Workspace initialDocuments={documents} initialFolders={folders} initialActivities={activities} initialNow={Date.now()} />;
}
