import { afterEach, describe, expect, it } from "vitest";
import { isValidVpa, normaliseUtr, upiAmount, upiPayee, upiPayUri, upiReference } from "@/lib/commerce/upi";

describe("direct UPI helpers", () => {
  afterEach(() => {
    delete process.env.UPI_PAYEE_VPA;
    delete process.env.UPI_PAYEE_NAME;
  });

  it("formats paise as the rupee string UPI expects", () => {
    expect(upiAmount(120_000)).toBe("1200.00");
    expect(upiAmount(29_905)).toBe("299.05");
    expect(upiAmount(1)).toBe("0.01");
    expect(() => upiAmount(0)).toThrow();
    expect(() => upiAmount(10.5)).toThrow();
  });

  it("builds an NPCI upi://pay link with every field encoded", () => {
    const uri = upiPayUri({ payee: { vpa: "temple@okaxis", name: "Temple of Healing" }, amountPaise: 29_900, reference: "TOHABC123", note: "TOHABC123 Temple Plus & more" });
    expect(uri.startsWith("upi://pay?")).toBe(true);
    expect(uri).not.toContain("+");
    const q = new URL(uri.replace("upi://pay", "https://x.invalid/pay")).searchParams;
    expect(Object.fromEntries(q)).toEqual({ pa: "temple@okaxis", pn: "Temple of Healing", am: "299.00", cu: "INR", tr: "TOHABC123", tn: "TOHABC123 Temple Plus & more" });
  });

  it("accepts only 12-digit UTRs, tolerating spaces and dashes", () => {
    expect(normaliseUtr("4123 4567 8901")).toBe("412345678901");
    expect(normaliseUtr("4123-4567-8901")).toBe("412345678901");
    expect(normaliseUtr("41234567890")).toBeNull();
    expect(normaliseUtr("4123456789012")).toBeNull();
    expect(normaliseUtr("ABC123456789")).toBeNull();
    expect(normaliseUtr("")).toBeNull();
  });

  it("validates UPI IDs and refuses to configure a malformed payee", () => {
    expect(isValidVpa("temple.healing@okhdfcbank")).toBe(true);
    expect(isValidVpa("9876543210@ybl")).toBe(true);
    expect(isValidVpa("not-a-vpa")).toBe(false);
    expect(isValidVpa("a@b c")).toBe(false);
    process.env.UPI_PAYEE_VPA = "broken";
    process.env.UPI_PAYEE_NAME = "Temple";
    expect(upiPayee()).toBeNull();
    process.env.UPI_PAYEE_VPA = "temple@okaxis";
    expect(upiPayee()).toEqual({ vpa: "temple@okaxis", name: "Temple" });
  });

  it("derives a short alphanumeric reference from the payment id", () => {
    expect(upiReference("cmabc_def-1234567890")).toBe("TOH1234567890");
    expect(upiReference("cmabcdefghijkl")).toMatch(/^TOH[A-Z0-9]{10}$/);
  });
});
