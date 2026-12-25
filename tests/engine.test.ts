import { describe, expect, it } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { exportWatermarkedPdf, mapDisplayPointToPdf, safePdfName } from "../src/pdf/engine";
import type { WatermarkSettings } from "../src/types";

const settings: WatermarkSettings = {
  kind: "text", text: "CONFIDENTIAL", color: "#777777", fontSize: 24,
  opacity: 0.25, rotation: -30, scale: 1, x: 0.5, y: 0.5
};

async function samplePdf(pageCount = 3) {
  const pdf = await PDFDocument.create();
  const sizes: [number, number][] = [[600, 800], [800, 600], [400, 400]];
  for (let index = 0; index < pageCount; index++) {
    pdf.addPage(sizes[index % sizes.length]);
  }
  return new Uint8Array(await pdf.save());
}

describe("mapDisplayPointToPdf", () => {
  const width = 600;
  const height = 800;

  it("maps top-left display coordinates on an unrotated page", () => {
    expect(mapDisplayPointToPdf(0.25, 0.75, width, height, 0)).toEqual({ x: 150, y: 200 });
  });

  it("maps display coordinates on a page rotated 90 degrees", () => {
    expect(mapDisplayPointToPdf(0.25, 0.75, width, height, 90)).toEqual({ x: 450, y: 200 });
  });

  it("maps display coordinates on a page rotated 180 degrees", () => {
    expect(mapDisplayPointToPdf(0.25, 0.75, width, height, 180)).toEqual({ x: 450, y: 600 });
  });

  it("maps display coordinates on a page rotated 270 degrees", () => {
    expect(mapDisplayPointToPdf(0.25, 0.75, width, height, 270)).toEqual({ x: 150, y: 600 });
  });

  it("normalizes negative and over-one positions to the page bounds", () => {
    expect(mapDisplayPointToPdf(-1, 2, width, height, 0)).toEqual({ x: 0, y: 0 });
  });

  it("rejects invalid geometry and non-right-angle page rotation", () => {
    expect(() => mapDisplayPointToPdf(0.5, 0.5, 0, height, 0)).toThrow("Invalid page geometry");
    expect(() => mapDisplayPointToPdf(0.5, 0.5, width, height, 45)).toThrow("multiple of 90");
  });
});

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

  it("exports a 200-page mixed-size document without losing pages", async () => {
    const source = await samplePdf(200);
    const blob = await exportWatermarkedPdf(source, settings, "all", 1, "large-sample.pdf");
    const output = await PDFDocument.load(await blob.arrayBuffer());
    expect(output.getPageCount()).toBe(200);
    expect(blob.size).toBeGreaterThan(0);
  });

  it("exports only the selected page without changing document length", async () => {
    const source = await samplePdf();
    const blob = await exportWatermarkedPdf(source, settings, "current", 2, "sample.pdf");
    const output = await PDFDocument.load(await blob.arrayBuffer());
    expect(output.getPageCount()).toBe(3);
    expect(blob.size).toBeGreaterThan(0);
  });

  it("exports a rotated page while preserving its page rotation", async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([600, 800]);
    page.setRotation(degrees(90));
    const source = new Uint8Array(await pdf.save());
    const blob = await exportWatermarkedPdf(source, settings, "all", 1, "rotated.pdf");
    const output = await PDFDocument.load(await blob.arrayBuffer());
    expect(output.getPageCount()).toBe(1);
    expect(output.getPage(0).getRotation().angle).toBe(90);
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
