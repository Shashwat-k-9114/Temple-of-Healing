import { IconShield } from "@/components/ui/icons";

export function VerificationBadge({ status, isDemo, kind, verifiedAt }: { status: string; isDemo: boolean; kind: string; verifiedAt?: Date | null }) {
  if (isDemo)
    return (
      <span className="badge border-dashed" style={{ color: "var(--brass-text)" }} title="Demonstration profile — not a real practitioner; no credentials were verified.">
        Demonstration profile
      </span>
    );
  if (status !== "VERIFIED") return <span className="badge">Not yet verified</span>;
  return (
    <span className="badge" style={{ color: "var(--ok)", borderColor: "color-mix(in oklab, var(--ok) 40%, transparent)" }} title={verifiedAt ? `Credentials reviewed ${verifiedAt.toLocaleDateString("en-IN")}` : "Credentials reviewed"}>
      <IconShield size={13} /> {kind === "REGULATED_CLINICAL" ? "Verified clinician" : "Verified professional"}
    </span>
  );
}
