import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { exportWatermarkedPdf, safePdfName } from "../src/pdf/engine";
import type { WatermarkSettings } from "../src/types";

const settings: WatermarkSettings = {
  kind: "text", text: "CONFIDENTIAL", color: "#777777", fontSize: 24,
  opacity: 0.25, rotation: -30, scale: 1, x: 0.5, y: 0.5
};

async function samplePdf() {
  const pdf = await PDFDocument.create();
  pdf.addPage([600, 800]);
  pdf.addPage([800, 600]);
  pdf.addPage([400, 400]);
  return new Uint8Array(await pdf.save());
}

describe("safePdfName", () => {
  it("adds a watermarked suffix", () => expect(safePdfName("report.pdf")).toBe("report-watermarked.pdf"));
  it("removes unsafe filename characters", () => expect(safePdfName("../private:report.pdf")).toBe("..-private-report-watermarked.pdf"));
  it("uses a fallback for empty names", () => expect(safePdfName(".pdf")).toBe("document-watermarked.pdf"));
});

describe("exportWatermarkedPdf", () => {
  it("exports all pages and preserves the page count", async () => {
    const source = await samplePdf();
    const blob = await exportWatermarkedPdf(source, settings, "all", 1, "sample.pdf");
    const output = await PDFDocument.load(await blob.arrayBuffer());
    expect(output.getPageCount()).toBe(3);
    expect(blob.type).toBe("application/pdf");
  });

  it("exports only the selected page without changing document length", async () => {
    const source = await samplePdf();
    const blob = await exportWatermarkedPdf(source, settings, "current", 2, "sample.pdf");
    const output = await PDFDocument.load(await blob.arrayBuffer());
    expect(output.getPageCount()).toBe(3);
    expect(blob.size).toBeGreaterThan(0);
  });

  it("rejects an empty text watermark", async () => {
    const source = await samplePdf();
    await expect(exportWatermarkedPdf(source, { ...settings, text: "  " }, "all", 1, "sample.pdf"))
      .rejects.toThrow("Enter watermark text");
  });

  it("rejects an out-of-range page", async () => {
    const source = await samplePdf();
    await expect(exportWatermarkedPdf(source, settings, "current", 4, "sample.pdf"))
      .rejects.toThrow("selected page does not exist");
  });
});
