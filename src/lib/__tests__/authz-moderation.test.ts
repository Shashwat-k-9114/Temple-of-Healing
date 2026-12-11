import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
import { ALL_PERMISSIONS, permissionsFor, rolePermissions } from "@/lib/authz";
import { screenClaims, screenHarassment } from "@/lib/moderation";
import { renderMarkdown } from "@/lib/markdown";

describe("RBAC: segregation of duties", () => {
  it("an editor has no financial or role-management privileges", () => {
    const p = permissionsFor(false, ["EDITOR"]);
    expect(p.has("content.review")).toBe(true);
    for (const x of ["finance.view", "finance.refund", "finance.payouts", "users.manage_roles", "experts.verify"] as const) expect(p.has(x)).toBe(false);
  });

  it("support can see users but not moderation, finance or verification", () => {
    const p = permissionsFor(false, ["SUPPORT"]);
    expect(p.has("users.view")).toBe(true);
    for (const x of ["moderation.act", "finance.view", "experts.verify", "ai.configure"] as const) expect(p.has(x)).toBe(false);
  });

  it("no permission anywhere grants access to journals, Guide conversations or consultation notes", () => {
    const all = [...ALL_PERMISSIONS, ...(["EDITOR", "MODERATOR", "VERIFIER", "FINANCE", "SUPPORT", "AI_ADMIN", "EVENTS"] as const).flatMap(rolePermissions)];
    expect(all.some((p) => /journal|conversation|consultation|notes/i.test(p))).toBe(false);
  });

  it("only the super-administrator can manage roles, settings and the audit log", () => {
    const everyRole = permissionsFor(false, ["EDITOR", "MODERATOR", "VERIFIER", "FINANCE", "SUPPORT", "AI_ADMIN", "EVENTS"]);
    for (const x of ["users.manage_roles", "platform.settings", "audit.view"] as const) {
      expect(everyRole.has(x)).toBe(false);
      expect(permissionsFor(true, []).has(x)).toBe(true);
    }
  });

  it("a plain member has no staff permissions", () => {
    expect(permissionsFor(false, []).size).toBe(0);
  });
});

describe("moderation screening", () => {
  it.each([
    ["This oil cures cancer in a week", "cure_claim"],
    ["A miracle cure for everything", "miracle_claim"],
    ["Throw away your insulin, trust the process", "stop_treatment"],
    ["Chemo is poison", "anti_medical"],
    ["WhatsApp me for cure", "solicitation"],
  ])("holds %s for review (%s)", (text, flag) => {
    expect(screenClaims(text)).toContain(flag);
  });

  it("leaves ordinary sharing alone", () => {
    expect(screenClaims("Ten minutes of slow breathing helped me settle before my exam.")).toEqual([]);
  });

  it("flags harassment", () => {
    expect(screenHarassment("you should just die")).toBe(true);
    expect(screenHarassment("I disagree with your take")).toBe(false);
  });
});

describe("markdown rendering is XSS-safe", () => {
  it("escapes raw HTML and refuses javascript: links", () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n[click](javascript:alert(1)) and <img src=x onerror=alert(1)>');
    expect(html).not.toMatch(/<script|<img|<a\s|href=/i); // the javascript: link stays inert text
    expect(html).toContain("&lt;script&gt;");
  });

  it("renders headings, lists and safe links", () => {
    const html = renderMarkdown("## Title\n\n- one\n- two\n\n[NIMH](https://www.nimh.nih.gov)");
    expect(html).toContain("<h2>Title</h2>");
    expect(html).toContain("<li>one</li>");
    expect(html).toMatch(/<a [^>]*href="https:\/\/www\.nimh\.nih\.gov"/);
  });
});
