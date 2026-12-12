import { Workspace } from "@/components/workspace";
import { getWorkspace } from "@/db/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { documents, folders, activities } = await getWorkspace();
  // Server Component: use one request timestamp for consistent client-side activity statistics.
  // eslint-disable-next-line react-hooks/purity
  const initialNow = Date.now();
  return <Workspace initialDocuments={documents} initialFolders={folders} initialActivities={activities} initialNow={initialNow} />;
}
