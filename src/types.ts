export type WatermarkKind = "text" | "image";
export type ApplyScope = "all" | "current";

export interface WatermarkSettings {
  kind: WatermarkKind; text: string; color: string; fontSize: number;
  opacity: number; rotation: number; scale: number; x: number; y: number;
  imageBytes?: Uint8Array; imageType?: "png" | "jpg";
}

export interface WatermarkLayer extends WatermarkSettings {
  id: string; name: string; visible: boolean;
}
