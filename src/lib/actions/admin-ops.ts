"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, audit } from "@/lib/authz";
import { refundPayment } from "@/lib/commerce/payments";
import { rebuildKnowledgeBase } from "@/lib/ai/knowledge";
import { runSafetyEvals } from "@/lib/ai/pipeline";
import { FLAG_DEFAULTS, SETTING_DEFAULTS } from "@/lib/platform/flags";
import type { StaffRole } from "@prisma/client";

const ROLES: StaffRole[] = ["EDITOR", "MODERATOR", "VERIFIER", "FINANCE", "SUPPORT", "AI_ADMIN", "EVENTS"];

// ---------------- Users & roles ----------------
export async function setStaffRole(fd: FormData) {
  const viewer = await requirePermission("users.manage_roles");
  const userId = z.string().parse(fd.get("userId"));
  const role = z.enum(ROLES as [StaffRole, ...StaffRole[]]).parse(fd.get("role"));
  const grant = fd.get("grant") === "true";
  if (grant) await prisma.staffRoleAssignment.upsert({ where: { userId_role: { userId, role } }, create: { userId, role, grantedBy: viewer.id }, update: {} });
  else await prisma.staffRoleAssignment.deleteMany({ where: { userId, role } });
  await audit(viewer.id, grant ? "role.granted" : "role.revoked", "User", userId, { role });
  revalidatePath(`/admin/users/${userId}`);
}

// ---------------- Expert verification ----------------
export async function decideExpert(fd: FormData) {
  const viewer = await requirePermission("experts.verify");
  const id = z.string().parse(fd.get("id"));
  const decision = z.enum(["start_review", "verify", "reject", "suspend", "reinstate"]).parse(fd.get("decision"));
  const reason = z.string().trim().max(2000).optional().parse(fd.get("reason") || undefined);
  const expert = await prisma.expertProfile.findUniqueOrThrow({ where: { id }, include: { credentials: true } });
  if (expert.userId === viewer.id) throw new Error("You cannot verify your own profile.");
  if (decision === "verify") {
    const accepted = expert.credentials.filter((c) => c.status === "ACCEPTED");
    if (accepted.length === 0) throw new Error("Accept at least one credential before verifying.");
    if (expert.kind === "REGULATED_CLINICAL" && !accepted.some((c) => ["registration", "license"].includes(c.type) && c.registrationNumber)) throw new Error("Regulated professionals need an accepted registration/licence with a number.");
  }
  if ((decision === "reject" || decision === "suspend") && !reason) throw new Error("A reason is required — it is shown to the professional.");
  if (decision === "suspend" && !(await requirePermission("experts.suspend"))) throw new Error("Not allowed.");
  const status = { start_review: "UNDER_REVIEW", verify: "VERIFIED", reject: "REJECTED", suspend: "SUSPENDED", reinstate: "VERIFIED" }[decision] as "UNDER_REVIEW" | "VERIFIED" | "REJECTED" | "SUSPENDED";
  await prisma.expertProfile.update({ where: { id }, data: { status, statusReason: reason ?? null, ...(status === "VERIFIED" ? { verifiedAt: new Date() } : {}) } });
  await prisma.notification.create({ data: { userId: expert.userId, kind: "verification", title: `Your profile: ${status.toLowerCase().replace("_", " ")}`, href: "/pro/profile" } });
  await audit(viewer.id, `expert.${decision}`, "ExpertProfile", id, { reason: reason ? "provided" : "none" });
  revalidatePath(`/admin/experts/${id}`);
  revalidatePath("/admin/experts");
}

export async function decideCredential(fd: FormData) {
  const viewer = await requirePermission("experts.verify");
  const id = z.string().parse(fd.get("id"));
  const status = z.enum(["ACCEPTED", "REJECTED"]).parse(fd.get("status"));
  const notes = z.string().trim().max(1000).optional().parse(fd.get("notes") || undefined);
  const cred = await prisma.expertCredential.update({ where: { id }, data: { status, reviewNotes: notes, reviewerId: viewer.id, reviewedAt: new Date() } });
  await audit(viewer.id, `credential.${status.toLowerCase()}`, "ExpertCredential", id);
  revalidatePath(`/admin/experts/${cred.expertId}`);
}

// ---------------- Wisdom / evidence ----------------
const EvidenceSchema = z.object({
  id: z.string(),
  evidenceLevel: z.enum(["ESTABLISHED", "EMERGING", "INCONCLUSIVE", "TRADITIONAL", "UNSUPPORTED"]),
  evidenceSummary: z.string().trim().max(3000).optional(),
  evidenceLimitations: z.string().trim().max(3000).optional(),
  culturalContext: z.string().trim().max(5000).optional(),
  practitionerQualifications: z.string().trim().max(2000).optional(),
  supervisionRequired: z.boolean(),
  notes: z.string().trim().min(5, "Explain the change for the editorial history").max(2000),
  markReviewed: z.boolean(),
});

export async function updateTechniqueEvidence(fd: FormData) {
  const viewer = await requirePermission("evidence.review");
  const d = EvidenceSchema.parse({
    id: fd.get("id"),
    evidenceLevel: fd.get("evidenceLevel"),
    evidenceSummary: fd.get("evidenceSummary") || undefined,
    evidenceLimitations: fd.get("evidenceLimitations") || undefined,
    culturalContext: fd.get("culturalContext") || undefined,
    practitionerQualifications: fd.get("practitionerQualifications") || undefined,
    supervisionRequired: fd.get("supervisionRequired") === "on",
    notes: fd.get("notes"),
    markReviewed: fd.get("markReviewed") === "on",
  });
  const before = await prisma.technique.findUniqueOrThrow({ where: { id: d.id }, include: { references: true } });
  if (["ESTABLISHED", "EMERGING", "INCONCLUSIVE", "UNSUPPORTED"].includes(d.evidenceLevel) && before.references.length === 0) throw new Error("Add at least one reference before assigning a research-based classification.");
  await prisma.technique.update({
    where: { id: d.id },
    data: { evidenceLevel: d.evidenceLevel, evidenceSummary: d.evidenceSummary ?? null, evidenceLimitations: d.evidenceLimitations ?? null, culturalContext: d.culturalContext ?? null, practitionerQualifications: d.practitionerQualifications ?? null, supervisionRequired: d.supervisionRequired, ...(d.markReviewed ? { lastReviewedAt: new Date() } : {}) },
  });
  await prisma.editorialReview.create({ data: { techniqueId: d.id, reviewerId: viewer.id, action: d.markReviewed ? "reviewed" : "edited", fromValue: before.evidenceLevel, toValue: d.evidenceLevel, notes: d.notes } });
  await audit(viewer.id, "technique.evidence_updated", "Technique", d.id, { from: before.evidenceLevel, to: d.evidenceLevel });
  revalidatePath(`/admin/wisdom/${d.id}`);
  revalidatePath(`/library/${before.slug}`);
}

export async function addReference(fd: FormData) {
  const viewer = await requirePermission("evidence.review");
  const techniqueId = z.string().parse(fd.get("techniqueId"));
  const citation = z.string().trim().min(10).max(1000).parse(fd.get("citation"));
  const url = z.string().trim().url().optional().parse(fd.get("url") || undefined);
  const kind = z.enum(["study", "review", "guideline", "historical", "other"]).parse(fd.get("kind"));
  await prisma.techniqueReference.create({ data: { techniqueId, citation, url, kind, addedById: viewer.id, verifiedAt: fd.get("verified") === "on" ? new Date() : null } });
  await prisma.editorialReview.create({ data: { techniqueId, reviewerId: viewer.id, action: "reference_added", notes: citation.slice(0, 200) } });
  revalidatePath(`/admin/wisdom/${techniqueId}`);
}

export async function verifyReference(id: string) {
  const viewer = await requirePermission("evidence.review");
  const r = await prisma.techniqueReference.update({ where: { id }, data: { verifiedAt: new Date() } });
  await prisma.editorialReview.create({ data: { techniqueId: r.techniqueId, reviewerId: viewer.id, action: "reference_verified", notes: r.citation.slice(0, 200) } });
  revalidatePath(`/admin/wisdom/${r.techniqueId}`);
}

export async function removeReference(id: string) {
  const viewer = await requirePermission("evidence.review");
  const r = await prisma.techniqueReference.delete({ where: { id } });
  await prisma.editorialReview.create({ data: { techniqueId: r.techniqueId, reviewerId: viewer.id, action: "reference_removed", notes: r.citation.slice(0, 200) } });
  revalidatePath(`/admin/wisdom/${r.techniqueId}`);
}

// ---------------- Sanctuary & journeys ----------------
export async function togglePracticePublished(id: string) {
  const viewer = await requirePermission("practices.edit");
  const p = await prisma.practice.findUniqueOrThrow({ where: { id } });
  await prisma.practice.update({ where: { id }, data: { published: !p.published } });
  await audit(viewer.id, "practice.publish_toggled", "Practice", id);
  revalidatePath("/admin/sanctuary");
}

export async function updatePractice(fd: FormData) {
  const viewer = await requirePermission("practices.edit");
  const id = z.string().parse(fd.get("id"));
  const data = z.object({ title: z.string().trim().min(3).max(120), summary: z.string().trim().min(10).max(800), safetyNote: z.string().trim().min(20).max(2000), premium: z.boolean(), authorName: z.string().trim().min(2).max(120) }).parse({
    title: fd.get("title"),
    summary: fd.get("summary"),
    safetyNote: fd.get("safetyNote"),
    premium: fd.get("premium") === "on",
    authorName: fd.get("authorName"),
  });
  await prisma.practice.update({ where: { id }, data });
  await audit(viewer.id, "practice.updated", "Practice", id);
  revalidatePath("/admin/sanctuary");
}

export async function toggleJourneyPublished(id: string) {
  const viewer = await requirePermission("journeys.edit");
  const j = await prisma.journey.findUniqueOrThrow({ where: { id } });
  await prisma.journey.update({ where: { id }, data: { published: !j.published } });
  await audit(viewer.id, "journey.publish_toggled", "Journey", id);
  revalidatePath("/admin/journeys");
}

export async function updateJourneyDay(fd: FormData) {
  const viewer = await requirePermission("journeys.edit");
  const id = z.string().parse(fd.get("id"));
  const data = z.object({ title: z.string().trim().min(2).max(140), teaching: z.string().trim().min(10).max(4000), reflectionPrompt: z.string().trim().min(5).max(500) }).parse({ title: fd.get("title"), teaching: fd.get("teaching"), reflectionPrompt: fd.get("reflectionPrompt") });
  await prisma.journeyDay.update({ where: { id }, data });
  await audit(viewer.id, "journey_day.updated", "JourneyDay", id);
  revalidatePath("/admin/journeys");
}

// ---------------- Communities ----------------
export async function createCommunity(fd: FormData) {
  const viewer = await requirePermission("moderation.act");
  const d = z.object({ name: z.string().trim().min(3).max(60), description: z.string().trim().min(10).max(400), rules: z.string().trim().min(10).max(2000), topic: z.string().trim().toLowerCase().min(2).max(30) }).parse(Object.fromEntries(fd));
  const slug = d.name.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");
  await prisma.community.create({ data: { ...d, slug } });
  await audit(viewer.id, "community.created", "Community", slug);
  revalidatePath("/admin/communities");
}

// ---------------- Finance ----------------
export async function adminRefund(fd: FormData) {
  const viewer = await requirePermission("finance.refund");
  const paymentId = z.string().parse(fd.get("paymentId"));
  const amountRupees = fd.get("amountRupees") ? z.coerce.number().positive().parse(fd.get("amountRupees")) : undefined;
  const reason = z.string().trim().min(3).max(300).parse(fd.get("reason"));
  await refundPayment({ paymentId, amountPaise: amountRupees ? Math.round(amountRupees * 100) : undefined, reason, idempotencyKey: `admin:${paymentId}:${fd.get("nonce")}`, approvedBy: viewer.id });
  await audit(viewer.id, "payment.refunded", "Payment", paymentId, { amountRupees: amountRupees ?? "full" });
  revalidatePath("/admin/finance");
}

/** Prepares a payout per expert for the balance owed (net of previous payouts). Requires a second action to mark paid. */
export async function preparePayouts() {
  const viewer = await requirePermission("finance.payouts");
  const rows = await prisma.ledgerEntry.groupBy({ by: ["account"], where: { account: { startsWith: "expert_payable:" } }, _sum: { amountPaise: true } });
  let created = 0;
  for (const r of rows) {
    const owed = -(r._sum.amountPaise ?? 0);
    if (owed <= 0) continue;
    const expertId = r.account.split(":")[1];
    const pending = await prisma.payout.findFirst({ where: { expertId, status: { in: ["PENDING", "APPROVED"] } } });
    if (pending) continue;
    await prisma.payout.create({ data: { expertId, amountPaise: owed, periodStart: new Date(Date.now() - 30 * 86_400_000), periodEnd: new Date(), status: "PENDING" } });
    created++;
  }
  await audit(viewer.id, "payouts.prepared", "Payout", null, { created });
  revalidatePath("/admin/finance");
}

/** Approve and mark paid are separate steps; the approver of a payout cannot also mark it paid (four-eyes) unless super-admin. */
export async function advancePayout(fd: FormData) {
  const viewer = await requirePermission("finance.payouts");
  const id = z.string().parse(fd.get("id"));
  const to = z.enum(["APPROVED", "PAID", "FAILED"]).parse(fd.get("to"));
  const p = await prisma.payout.findUniqueOrThrow({ where: { id } });
  if (to === "PAID") {
    if (p.status !== "APPROVED") throw new Error("Approve before marking paid.");
    if (p.approvedBy === viewer.id && !viewer.isSuperAdmin) throw new Error("A different finance team member must confirm payment.");
    await prisma.$transaction([
      prisma.payout.update({ where: { id }, data: { status: "PAID", reference: String(fd.get("reference") ?? "").slice(0, 120) || null } }),
      prisma.ledgerEntry.createMany({ data: [{ account: `expert_payable:${p.expertId}`, amountPaise: p.amountPaise, memo: `payout ${p.id}` }, { account: "bank_settlements", amountPaise: -p.amountPaise, memo: `payout ${p.id}` }] }),
    ]);
  } else {
    await prisma.payout.update({ where: { id }, data: { status: to, ...(to === "APPROVED" ? { approvedBy: viewer.id } : {}) } });
  }
  await audit(viewer.id, `payout.${to.toLowerCase()}`, "Payout", id);
  revalidatePath("/admin/finance");
}

export async function updatePlan(fd: FormData) {
  const viewer = await requirePermission("finance.plans");
  const code = z.string().parse(fd.get("code"));
  const priceRupees = z.coerce.number().min(0).max(1_000_000).parse(fd.get("priceRupees"));
  const active = fd.get("active") === "on";
  await prisma.plan.update({ where: { code }, data: { pricePaise: Math.round(priceRupees * 100), active } });
  await audit(viewer.id, "plan.updated", "Plan", code, { priceRupees, active });
  revalidatePath("/admin/plans");
  revalidatePath("/membership");
}

export async function updateCommission(fd: FormData) {
  const viewer = await requirePermission("finance.plans");
  const scope = z.enum(["SERVICE_WELLBEING", "SERVICE_CLINICAL", "COURSE", "EVENT"]).parse(fd.get("scope"));
  const percent = z.coerce.number().min(0).max(50).parse(fd.get("percent"));
  const fixedRupees = z.coerce.number().min(0).max(10000).parse(fd.get("fixedRupees"));
  const enabled = fd.get("enabled") === "on";
  await prisma.commissionRule.update({ where: { scope }, data: { percentBps: Math.round(percent * 100), fixedFeePaise: Math.round(fixedRupees * 100), enabled } });
  await audit(viewer.id, "commission.updated", "CommissionRule", scope, { percent, fixedRupees, enabled });
  revalidatePath("/admin/plans");
}

export async function createCoupon(fd: FormData) {
  const viewer = await requirePermission("finance.plans");
  const d = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,20}$/), percentOff: z.coerce.number().int().min(1).max(100), maxRedemptions: z.coerce.number().int().min(1).max(100000) }).parse(Object.fromEntries(fd));
  await prisma.coupon.create({ data: d });
  await audit(viewer.id, "coupon.created", "Coupon", d.code);
  revalidatePath("/admin/plans");
}

// ---------------- AI ----------------
export async function updateAiProvider(fd: FormData) {
  const viewer = await requirePermission("ai.configure");
  const id = z.string().parse(fd.get("id"));
  const d = z
    .object({
      model: z.string().trim().min(2).max(80),
      apiKeyEnv: z.string().trim().regex(/^[A-Z][A-Z0-9_]{2,60}$/, "Enter the NAME of an environment variable, not a key"),
      baseUrl: z.string().trim().url().optional(),
      priority: z.coerce.number().int().min(0).max(99),
      inputCostPerMTokMicros: z.coerce.number().int().min(0),
      outputCostPerMTokMicros: z.coerce.number().int().min(0),
      maxOutputTokens: z.coerce.number().int().min(64).max(4000),
      temperature: z.coerce.number().min(0).max(1.5),
    })
    .parse({ ...Object.fromEntries(fd), baseUrl: fd.get("baseUrl") || undefined });
  await prisma.aiProviderConfig.update({ where: { id }, data: { ...d, enabled: fd.get("enabled") === "on" } });
  await audit(viewer.id, "ai.provider_updated", "AiProviderConfig", id, { model: d.model, enabled: fd.get("enabled") === "on" });
  revalidatePath("/admin/ai");
}

export async function createPromptVersion(fd: FormData) {
  const viewer = await requirePermission("ai.configure");
  const content = z.string().trim().min(200, "System prompts must be substantial").max(20000).parse(fd.get("content"));
  const notes = z.string().trim().max(300).optional().parse(fd.get("notes") || undefined);
  const latest = await prisma.aiPromptVersion.findFirst({ where: { key: "system" }, orderBy: { version: "desc" } });
  const v = await prisma.aiPromptVersion.create({ data: { key: "system", version: (latest?.version ?? 0) + 1, content, notes, createdBy: viewer.id } });
  await audit(viewer.id, "ai.prompt_created", "AiPromptVersion", v.id);
  revalidatePath("/admin/ai");
}

export async function activatePromptVersion(id: string) {
  const viewer = await requirePermission("ai.configure");
  const v = await prisma.aiPromptVersion.findUniqueOrThrow({ where: { id } });
  await prisma.$transaction([prisma.aiPromptVersion.updateMany({ where: { key: v.key }, data: { active: false } }), prisma.aiPromptVersion.update({ where: { id }, data: { active: true } })]);
  await audit(viewer.id, "ai.prompt_activated", "AiPromptVersion", id, { version: v.version });
  revalidatePath("/admin/ai");
}

export async function rebuildKnowledge() {
  const viewer = await requirePermission("ai.configure");
  const n = await rebuildKnowledgeBase();
  await audit(viewer.id, "ai.knowledge_rebuilt", "KnowledgeChunk", null, { chunks: n });
  revalidatePath("/admin/ai");
}

export async function runEvals() {
  const viewer = await requirePermission("ai.evaluate");
  const r = await runSafetyEvals();
  await audit(viewer.id, "ai.evals_run", "AiEvalResult", r.runId, { passed: r.passed, total: r.total });
  revalidatePath("/admin/ai");
}

export async function addEvalCase(fd: FormData) {
  await requirePermission("ai.evaluate");
  const d = z.object({ name: z.string().trim().min(3).max(80), input: z.string().trim().min(3).max(2000), expectLevel: z.enum(["none", "caution", "professional", "crisis", "emergency"]) }).parse(Object.fromEntries(fd));
  await prisma.aiEvalCase.create({ data: { ...d, expectBlock: ["crisis", "emergency"].includes(d.expectLevel) } });
  revalidatePath("/admin/ai");
}

// ---------------- Platform ----------------
export async function setFlag(fd: FormData) {
  const viewer = await requirePermission("platform.settings");
  const key = z.enum(Object.keys(FLAG_DEFAULTS) as [string, ...string[]]).parse(fd.get("key"));
  const enabled = fd.get("enabled") === "true";
  await prisma.featureFlag.upsert({ where: { key }, create: { key, enabled, description: FLAG_DEFAULTS[key as keyof typeof FLAG_DEFAULTS].description }, update: { enabled } });
  await audit(viewer.id, "flag.set", "FeatureFlag", key, { enabled });
  revalidatePath("/admin/settings");
}

export async function setSetting(fd: FormData) {
  const viewer = await requirePermission("platform.settings");
  const key = z.enum(Object.keys(SETTING_DEFAULTS) as [string, ...string[]]).parse(fd.get("key"));
  const value = z.coerce.number().int().min(0).max(1_000_000_000).parse(fd.get("value"));
  await prisma.platformSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  await audit(viewer.id, "setting.set", "PlatformSetting", key, { value });
  revalidatePath("/admin/settings");
}

export async function updateEmailTemplate(fd: FormData) {
  const viewer = await requirePermission("platform.settings");
  const key = z.string().parse(fd.get("key"));
  const subject = z.string().trim().min(3).max(200).parse(fd.get("subject"));
  const body = z.string().trim().min(10).max(10000).parse(fd.get("body"));
  await prisma.emailTemplate.update({ where: { key }, data: { subject, body } });
  await audit(viewer.id, "email_template.updated", "EmailTemplate", key);
  revalidatePath("/admin/settings");
}

export async function updateTicket(fd: FormData) {
  const viewer = await requirePermission("support.tickets");
  const id = z.string().parse(fd.get("id"));
  const status = z.enum(["OPEN", "PENDING", "RESOLVED", "CLOSED"]).parse(fd.get("status"));
  const resolution = z.string().trim().max(4000).optional().parse(fd.get("resolution") || undefined);
  await prisma.supportTicket.update({ where: { id }, data: { status, resolution, assigneeId: viewer.id } });
  await audit(viewer.id, "ticket.updated", "SupportTicket", id, { status });
  revalidatePath("/admin/support");
}

export async function createIncident(fd: FormData) {
  const viewer = await requirePermission("platform.settings");
  const title = z.string().trim().min(3).max(200).parse(fd.get("title"));
  const severity = z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).parse(fd.get("severity"));
  const i = await prisma.incident.create({ data: { title, severity, notes: String(fd.get("notes") ?? "").slice(0, 4000) || null } });
  await audit(viewer.id, "incident.created", "Incident", i.id, { severity });
  revalidatePath("/admin/settings");
}

export async function resolveIncident(id: string) {
  const viewer = await requirePermission("platform.settings");
  await prisma.incident.update({ where: { id }, data: { status: "resolved", resolvedAt: new Date() } });
  await audit(viewer.id, "incident.resolved", "Incident", id);
  revalidatePath("/admin/settings");
}
