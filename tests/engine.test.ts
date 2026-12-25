import { describe, expect, it } from "vitest";
import { safePdfName } from "../src/pdf/engine";

describe("safePdfName", () => {
  it("adds a watermarked suffix", () => expect(safePdfName("report.pdf")).toBe("report-watermarked.pdf"));
  it("removes unsafe filename characters", () => expect(safePdfName("../private:report.pdf")).toBe("..-private-report-watermarked.pdf"));
  it("uses a fallback for empty names", () => expect(safePdfName(".pdf")).toBe("document-watermarked.pdf"));
});