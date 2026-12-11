import { requirePermission } from "@/lib/authz";
import { ContentEditor } from "@/components/studio/content-editor";
import { AdminTitle } from "../../ui";

export const metadata = { title: "Admin · New piece" };

export default async function AdminNewContent() {
  await requirePermission("content.edit");
  return (<div><AdminTitle eyebrow="Temple Studios" title="New editorial piece" /><ContentEditor basePath="/admin/content" allowImprints={["temple_editorial", "temple_originals", "temple_moments", "temple_audio", "temple_talks", "temple_live"]} content={{ rightsHolder: "Temple of Healing" }} /></div>);
}
