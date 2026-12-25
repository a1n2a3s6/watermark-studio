import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import type { WatermarkSettings, ApplyScope } from "../types";

export interface LoadedPdf {
  bytes: Uint8Array;
  pageCount: number;
  fileName: string;
}

export async function inspectPdf(file: File): Promise<LoadedPdf> {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("Please choose a PDF document.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: false });
  return { bytes, pageCount: pdf.getPageCount(), fileName: file.name };
}

export async function renderPage(bytes: Uint8Array, pageNumber: number, canvas: HTMLCanvasElement, scale = 1.25): Promise<void> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: bytes.slice() });
  const doc = await task.promise;
  try {
    const page = await doc.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available in this browser.");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvasContext: context, viewport }).promise;
  } finally {
    await doc.destroy();
  }
}

export async function exportWatermarkedPdf(source: Uint8Array, settings: WatermarkSettings, scope: ApplyScope, currentPage: number, _outputName: string): Promise<Blob> {
  if (!Number.isInteger(currentPage) || currentPage < 1) throw new Error("Choose a valid page number.");
  if (!Number.isFinite(settings.opacity) || settings.opacity < 0 || settings.opacity > 1) throw new Error("Opacity must be between 0 and 1.");
  if (!Number.isFinite(settings.scale) || settings.scale <= 0) throw new Error("Scale must be greater than zero.");
  if (settings.kind === "text" && !settings.text.trim()) throw new Error("Enter watermark text before exporting.");
  const pdf = await PDFDocument.load(source.slice());
  const pages = pdf.getPages();
  if (scope === "current" && currentPage > pages.length) throw new Error("The selected page does not exist.");
  const font = settings.kind === "text" ? await pdf.embedFont(StandardFonts.Helvetica) : undefined;
  let image: Awaited<ReturnType<typeof pdf.embedPng>> | Awaited<ReturnType<typeof pdf.embedJpg>> | undefined;

  if (settings.kind === "image") {
    if (!settings.imageBytes || !settings.imageType) throw new Error("Upload a watermark image first.");
    image = settings.imageType === "png" ? await pdf.embedPng(settings.imageBytes) : await pdf.embedJpg(settings.imageBytes);
  }

  for (let index = 0; index < pages.length; index++) {
    if (scope === "current" && index !== currentPage - 1) continue;
    const page = pages[index];
    const { width, height } = page.getSize();
    const x = Math.max(0, Math.min(1, settings.x)) * width;
    const yFromTop = Math.max(0, Math.min(1, settings.y)) * height;
    const rotation = degrees(settings.rotation);

    if (settings.kind === "text") {
      const size = settings.fontSize * settings.scale;
      if (!font) throw new Error("Text font could not be initialized.");
      const textWidth = font.widthOfTextAtSize(settings.text, size);
      page.drawText(settings.text, {
        x: x - textWidth / 2, y: height - yFromTop - size / 2, size, font,
        color: rgb(parseInt(settings.color.slice(1, 3), 16) / 255, parseInt(settings.color.slice(3, 5), 16) / 255, parseInt(settings.color.slice(5, 7), 16) / 255),
        opacity: settings.opacity, rotate: rotation
      });
    } else if (image) {
      const ratio = image.width / image.height;
      const drawWidth = Math.min(width * 0.7, 180 * settings.scale);
      const drawHeight = drawWidth / ratio;
      page.drawImage(image, { x: x - drawWidth / 2, y: height - yFromTop - drawHeight / 2, width: drawWidth, height: drawHeight, opacity: settings.opacity, rotate: rotation });
    }
  }

  const output = await pdf.save({ useObjectStreams: true });
  const verified = await PDFDocument.load(output);
  if (verified.getPageCount() !== pages.length) throw new Error("Export validation failed: page count changed.");
  return new Blob([output as BlobPart], { type: "application/pdf" });
}

export function safePdfName(name: string): string {
  const base = name.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|]/g, "-").trim() || "document";
  return `${base}-watermarked.pdf`;
}