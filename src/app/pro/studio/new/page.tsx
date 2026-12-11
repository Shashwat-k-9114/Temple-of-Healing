import { ContentEditor } from "@/components/studio/content-editor";
import { requireExpert } from "../../lib";

export const metadata = { title: "New piece" };

export default async function NewPiece() {
  const { expert } = await requireExpert();
  return (
    <div>
      <p className="t-eyebrow">Content</p>
      <h1 className="t-title mt-2">New piece</h1>
      <div className="mt-8"><ContentEditor basePath="/pro/studio" allowImprints={["temple_talks", "temple_moments", "temple_audio", "temple_live"]} content={{ rightsHolder: expert.displayName }} /></div>
    </div>
  );
}
