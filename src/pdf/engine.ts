import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import type { WatermarkSettings, ApplyScope } from "../types";
import type { WatermarkLayer } from "../types";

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

export interface PdfPoint {
  x: number;
  y: number;
}

/**
 * Convert a point measured from the top-left of the visually rotated page
 * into PDF user-space coordinates (origin at the unrotated bottom-left).
 * x/y are normalized against the displayed page dimensions.
 */
export function mapDisplayPointToPdf(x: number, y: number, width: number, height: number, pageRotation: number): PdfPoint {
  if (![x, y, width, height, pageRotation].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new Error("Invalid page geometry.");
  }
  const normalizedRotation = ((pageRotation % 360) + 360) % 360;
  if (![0, 90, 180, 270].includes(normalizedRotation)) {
    throw new Error("PDF page rotation must be a multiple of 90 degrees.");
  }
  const u = Math.max(0, Math.min(1, x));
  const v = Math.max(0, Math.min(1, y));
  switch (normalizedRotation) {
    case 90: return { x: v * width, y: u * height };
    case 180: return { x: (1 - u) * width, y: v * height };
    case 270: return { x: (1 - v) * width, y: (1 - u) * height };
    default: return { x: u * width, y: (1 - v) * height };
  }
}

export async function exportWatermarkedPdf(source: Uint8Array, input: WatermarkSettings | WatermarkLayer[], scope: ApplyScope, currentPage: number, _outputName: string): Promise<Blob> {
  if (!Number.isInteger(currentPage) || currentPage < 1) throw new Error("Choose a valid page number.");
  const layers: WatermarkSettings[] = Array.isArray(input) ? input.filter(layer => layer.visible) : [input];
  if (!layers.length) throw new Error("Add at least one visible watermark layer before exporting.");
  for (const settings of layers) {
    if (!Number.isFinite(settings.opacity) || settings.opacity < 0 || settings.opacity > 1) throw new Error("Opacity must be between 0 and 1.");
    if (!Number.isFinite(settings.scale) || settings.scale <= 0) throw new Error("Scale must be greater than zero.");
    if (settings.kind === "text" && !settings.text.trim()) throw new Error("Enter watermark text before exporting.");
    if (settings.kind === "image" && (!settings.imageBytes || !settings.imageType)) throw new Error("Upload an image for every image watermark layer.");
    if (!/^#[0-9a-f]{6}$/i.test(settings.color)) throw new Error("Use a valid six-digit hex color.");
  }
  const pdf = await PDFDocument.load(source.slice());
  const pages = pdf.getPages();
  if (scope === "current" && currentPage > pages.length) throw new Error("The selected page does not exist.");
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const assets: Array<{ font?: typeof font; image?: Awaited<ReturnType<typeof pdf.embedPng>> }> = await Promise.all(layers.map(async settings => {
    if (settings.kind === "text") return { font };
    const image = settings.imageType === "png" ? await pdf.embedPng(settings.imageBytes!) : await pdf.embedJpg(settings.imageBytes!);
    return { image };
  }));
  for (let index = 0; index < pages.length; index++) {
    if (scope === "current" && index !== currentPage - 1) continue;
    const page = pages[index]; const { width, height } = page.getSize();
    for (let layerIndex = 0; layerIndex < layers.length; layerIndex++) {
      const settings = layers[layerIndex], asset = assets[layerIndex];
      const point = mapDisplayPointToPdf(settings.x, settings.y, width, height, page.getRotation().angle);
      const rotation = degrees(page.getRotation().angle - settings.rotation);
      if (settings.kind === "text") {
        const size = settings.fontSize * settings.scale;
        const textWidth = asset.font!.widthOfTextAtSize(settings.text, size);
        const textHeight = asset.font!.heightAtSize(size);
        const angle = rotation.angle * Math.PI / 180;
        const centerX = textWidth / 2;
        const centerY = textHeight / 2;
        const originX = point.x - (Math.cos(angle) * centerX - Math.sin(angle) * centerY);
        const originY = point.y - (Math.sin(angle) * centerX + Math.cos(angle) * centerY);
        const color = rgb(parseInt(settings.color.slice(1,3),16)/255, parseInt(settings.color.slice(3,5),16)/255, parseInt(settings.color.slice(5,7),16)/255);
        page.drawText(settings.text, { x: originX, y: originY, size, font: asset.font!, color, opacity: settings.opacity, rotate: rotation });
      } else if (asset.image) {
        const image = asset.image, drawWidth = Math.min(width*.7,180*settings.scale), drawHeight = drawWidth/(image.width/image.height);
        page.drawImage(image, { x:point.x-drawWidth/2, y:point.y-drawHeight/2, width:drawWidth, height:drawHeight, opacity:settings.opacity, rotate:rotation });
      }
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