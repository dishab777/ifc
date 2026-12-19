import { describe, expect, it } from "vitest";
import { customerPdfError, isPdfPayload } from "../lib/pdf-download";

describe("PDF download safeguards", () => {
  it("accepts only a PDF response with the PDF signature", () => {
    expect(isPdfPayload("application/pdf",new TextEncoder().encode("%PDF-1.7"))).toBe(true);
    expect(isPdfPayload("text/html",new TextEncoder().encode("%PDF-1.7"))).toBe(false);
    expect(isPdfPayload("application/pdf",new TextEncoder().encode("<html"))).toBe(false);
  });
  it("uses a safe customer error for unavailable generation", () => expect(customerPdfError(503)).not.toMatch(/fetch|database|stack/i));
});
