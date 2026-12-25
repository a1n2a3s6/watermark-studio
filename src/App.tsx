import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, Check, FileText,
  ImagePlus, LockKeyhole, Maximize2, MousePointer2, RotateCcw, ShieldCheck,
  Sparkles, Upload, X, ZoomIn, ZoomOut
} from "lucide-react";
import { exportWatermarkedPdf, inspectPdf, renderPage, safePdfName } from "./pdf/engine";
import type { LoadedPdf } from "./pdf/engine";
import type { ApplyScope, WatermarkSettings, WatermarkLayer } from "./types";

const initial: WatermarkSettings = {
  kind: "text", text: "CONFIDENTIAL", color: "#777777", fontSize: 42,
  opacity: .22, rotation: -35, scale: 1, x: .5, y: .52
};

type MobilePanel = "pages" | "design";

export default function App() {
  const [document, setDocument] = useState<LoadedPdf | null>(null);
  const [page, setPage] = useState(1);
  const [layers, setLayers] = useState<WatermarkLayer[]>([{ ...initial, id: "layer-1", name: "Confidential", visible: true }]);
  const [selectedLayerId, setSelectedLayerId] = useState("layer-1");
  const layerCounter = useRef(2);
  const settings = layers.find(layer => layer.id === selectedLayerId) ?? layers[0];
  const [scope, setScope] = useState<ApplyScope>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [previewScale, setPreviewScale] = useState(1);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>("design");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  const imageUrl = settings.imageBytes && settings.imageType ? getLayerImageUrl(settings.imageBytes, settings.imageType) : null;

  useEffect(() => {
    if (!document || !canvasRef.current) return;
    let active = true;
    let observer: ResizeObserver | undefined;
    const canvas = canvasRef.current;
    const syncPreviewScale = () => {
      if (active && canvas.width > 0) setPreviewScale(canvas.clientWidth / canvas.width);
    };
    renderPage(document.bytes, page, canvas)
      .then(() => {
        if (!active) return;
        syncPreviewScale();
        observer = new ResizeObserver(syncPreviewScale);
        observer.observe(canvas);
      })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : "Could not render this page."); });
    return () => { active = false; observer?.disconnect(); };
  }, [document, page]);

  async function loadFile(file?: File) {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const loaded = await inspectPdf(file);
      setDocument(loaded);
      setPage(1);
      setZoom(1);
      setMobilePanel("design");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open this PDF.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function loadWatermarkImage(file?: File) {
    if (!file) return;
    const type = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : null;
    if (!type) { setError("Use a PNG or JPEG watermark image."); return; }
    if (file.size > 15 * 1024 * 1024) { setError("Choose an image smaller than 15 MB."); return; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    updateMany({ kind: "image", imageBytes: bytes, imageType: type });
    setError("");
    if (imageRef.current) imageRef.current.value = "";
  }

  async function exportPdf() {
    if (!document) return;
    setBusy(true);
    setError("");
    try {
      const blob = await exportWatermarkedPdf(document.bytes, layers, scope, page, document.fileName);
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = safePdfName(document.fileName);
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  const updateMany = (patch: Partial<WatermarkSettings>) =>
    setLayers(current => current.map(layer => layer.id === selectedLayerId ? { ...layer, ...patch } : layer));
  const update = <K extends keyof WatermarkSettings>(key: K, value: WatermarkSettings[K]) =>
    updateMany({ [key]: value } as Pick<WatermarkSettings, K>);
  const goToPage = (next: number) => setPage(Math.max(1, Math.min(document?.pageCount ?? 1, next)));
  const setPosition = (x: number, y: number) => updateMany({ x, y });
  const addLayer = (kind: "text" | "image" = "text") => {
    const id = "layer-" + layerCounter.current++;
    const fresh: WatermarkLayer = { ...initial, id, name: (kind === "text" ? "Text " : "Image ") + (layers.length + 1), kind, text: kind === "text" ? "NEW WATERMARK" : "", visible: true, x: .5, y: .5, opacity: .28 };
    setLayers(current => [...current, fresh]); setSelectedLayerId(id);
  };
  const removeLayer = (id: string) => {
    if (layers.length === 1) { setError("Keep at least one layer in your design."); return; }
    const next = layers.filter(layer => layer.id !== id);
    setLayers(next);
    if (selectedLayerId === id) setSelectedLayerId(next[0].id);
  };
  const duplicateLayer = (layer: WatermarkLayer) => {
    const id = "layer-" + layerCounter.current++;
    setLayers(current => [...current, { ...layer, id, name: layer.name + " copy", x: Math.min(.9, layer.x + .04), y: Math.min(.9, layer.y + .04) }]);
    setSelectedLayerId(id);
  };
  const moveLayer = (id: string, direction: -1 | 1) => setLayers(current => {
    const index = current.findIndex(layer => layer.id === id), target = index + direction;
    if (index < 0 || target < 0 || target >= current.length) return current;
    const next = [...current]; [next[index], next[target]] = [next[target], next[index]]; return next;
  });
  const resetDesign = () => {
    const fresh: WatermarkLayer = { ...initial, id: "layer-1", name: "Confidential", visible: true, imageBytes: undefined, imageType: undefined };
    setLayers([fresh]); setSelectedLayerId(fresh.id); layerCounter.current = 2;
  };

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="/" aria-label="Watermark Studio home">
        <span className="brand-mark">W<span>.</span></span>
        <span className="brand-copy">watermark<span className="brand-light">studio</span><small>THE PDF WATERMARK WORKSPACE</small></span>
      </a>
      <div className="top-actions">
        <span className="privacy"><span className="privacy-dot"/><LockKeyhole size={13}/> Files stay on your device</span>
        {document
          ? <button className="button primary top-export" onClick={exportPdf} disabled={busy}><ArrowDownToLine size={16}/>{busy ? "Preparing…" : "Export PDF"}</button>
          : <a className="top-link" href="#how-it-works">How it works <ArrowRight size={14}/></a>}
      </div>
    </header>

    {!document ? <>
      <section className="welcome">
        <div className="eyebrow"><span className="eyebrow-line"/><Sparkles size={13}/> PRIVATE PDF DESIGN STUDIO<span className="eyebrow-line"/></div>
        <h1>Make every page<br/><em>leave a mark.</em></h1>
        <p className="intro">A beautifully precise way to watermark PDF documents. Design your signature, position it exactly, and apply it across your pages — without uploading your files.</p>
        <button className="dropzone" onClick={() => fileRef.current?.click()}
          onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add("is-dragging"); }}
          onDragLeave={e => e.currentTarget.classList.remove("is-dragging")}
          onDrop={e => { e.preventDefault(); e.currentTarget.classList.remove("is-dragging"); void loadFile(e.dataTransfer.files[0]); }}>
          <span className="upload-icon"><Upload size={22}/></span>
          <strong>{busy ? "Opening your document…" : "Drop your PDF here"}</strong>
          <span>or <u>browse files</u> on your device</span>
          <small>PDF DOCUMENTS <i/> LOCAL PROCESSING <i/> NO ACCOUNT REQUIRED</small>
        </button>
        <div className="trust-row">
          <span><ShieldCheck size={15}/> Private by design</span>
          <span><FileText size={15}/> Original PDF pages preserved</span>
          <span><Sparkles size={15}/> Text & image marks</span>
        </div>
      </section>
      <section className="seo-content" id="how-it-works">
        <div className="seo-heading"><span className="eyebrow">A BETTER PDF WORKFLOW</span><h2>Watermark PDFs with precision.</h2><p>Protect, label, and brand your PDF documents with a flexible watermark editor built for control.</p></div>
        <div className="feature-grid">
          <article><span className="feature-number">01</span><h3>Design your watermark</h3><p>Create a text watermark or add a transparent PNG logo. Tune color, size, opacity, rotation, and scale in a live preview.</p></article>
          <article><span className="feature-number">02</span><h3>Place it exactly</h3><p>Drag your watermark directly on the page or use precise position controls. Apply it to one page or the entire document.</p></article>
          <article><span className="feature-number">03</span><h3>Export privately</h3><p>Your document is processed in your browser. Download the watermarked PDF without sending its contents to our server.</p></article>
        </div>
        <div className="seo-note"><LockKeyhole size={17}/><span><strong>Privacy comes first.</strong> Your PDF is opened and processed locally in this browser session.</span></div>
      </section>
      <footer className="site-footer"><span>WATERMARK STUDIO <i/> OPEN SOURCE PDF TOOLS</span><a href="https://anasalhelaly.com" target="_blank" rel="noreferrer">Created by Anas Alhelaly <ArrowRight size={13}/></a></footer>
    </> : <>
      <div className="document-bar">
        <div className="file-ident"><span className="file-icon"><FileText size={17}/></span><span className="file-name">{document.fileName}</span><span className="file-pages">{document.pageCount} pages</span></div>
        <div className="document-actions"><span className="saved-state"><Check size={12}/> Ready to edit</span><button className="icon-button close-document" title="Close document" onClick={() => { setDocument(null); setError(""); }}><X size={17}/></button></div>
      </div>

      <nav className="mobile-workspace-tabs" aria-label="Workspace panels">
        <button className={mobilePanel === "pages" ? "active" : ""} onClick={() => setMobilePanel("pages")}><FileText size={15}/> Document</button>
        <button className={mobilePanel === "design" ? "active" : ""} onClick={() => setMobilePanel("design")}><Sparkles size={15}/> Design watermark</button>
      </nav>

      <div className="workspace">
        <aside className={`left-panel ${mobilePanel === "pages" ? "mobile-visible" : ""}`}>
          <div className="panel-kicker">YOUR DOCUMENT</div>
          <div className="doc-card"><div className="doc-icon"><FileText size={19}/></div><div className="doc-meta"><strong title={document.fileName}>{document.fileName}</strong><small>PDF DOCUMENT <i/> {document.pageCount} PAGES</small></div></div>
          <div className="panel-divider"/>
          <div className="pages-heading"><div><span className="panel-kicker">PAGE NAVIGATION</span><strong>{String(page).padStart(2, "0")} <small>/ {String(document.pageCount).padStart(2, "0")}</small></strong></div><span className="page-count-pill">{document.pageCount} total</span></div>
          <div className="page-stepper"><button className="step-button" disabled={page <= 1} onClick={() => goToPage(page - 1)} aria-label="Previous page"><ArrowLeft size={15}/></button><input aria-label="Current page number" type="number" min="1" max={document.pageCount} value={page} onChange={e => goToPage(Number(e.target.value) || 1)}/><button className="step-button" disabled={page >= document.pageCount} onClick={() => goToPage(page + 1)} aria-label="Next page"><ArrowRight size={15}/></button></div>
          <div className="page-progress"><span style={{ width: `${(page / document.pageCount) * 100}%` }}/></div>
          <div className="page-shortcuts"><button onClick={() => goToPage(1)}>First page</button><button onClick={() => goToPage(document.pageCount)}>Last page</button></div>
          <div className="scope-card"><span className="scope-icon"><ShieldCheck size={16}/></span><div><strong>Local session</strong><p>Your source PDF stays in this browser. Nothing is uploaded.</p></div></div>
          <button className="replace-file" onClick={() => fileRef.current?.click()}><Upload size={14}/> Replace PDF</button>
        </aside>

        <section className="preview-area">
          <div className="preview-toolbar">
            <div className="preview-label"><span className="live-dot"/><span>LIVE CANVAS</span><i/> <span className="preview-page-label">PAGE {page} OF {document.pageCount}</span></div>
            <div className="zoom-controls"><button onClick={() => setZoom(z => Math.max(.5, +(z - .1).toFixed(2)))} aria-label="Zoom out" disabled={zoom <= .5}><ZoomOut size={15}/></button><span>{Math.round(zoom * 100)}%</span><button onClick={() => setZoom(z => Math.min(1.5, +(z + .1).toFixed(2)))} aria-label="Zoom in" disabled={zoom >= 1.5}><ZoomIn size={15}/></button><i/><button onClick={() => setZoom(1)} aria-label="Fit page"><Maximize2 size={14}/></button></div>
          </div>
          <div className="paper-stage" onWheel={e => { e.preventDefault(); setZoom(current => Math.max(.5, Math.min(2.5, +(current * (e.deltaY < 0 ? 1.1 : .9)).toFixed(2)))); }}>
            <div className="paper-wrap" style={{ transform: `scale(${zoom})` }}
              onPointerDown={e => { if ((e.target as HTMLElement).closest(".watermark-preview")) { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); } }}
              onPointerMove={e => { if (!dragging) return; const rect = canvasRef.current?.getBoundingClientRect(); if (!rect || !rect.width || !rect.height) return; const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)); const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)); setLayers(current => current.map(layer => layer.id === selectedLayerId ? { ...layer, x, y } : layer)); }}
              onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)}>
              <canvas ref={canvasRef} className="pdf-canvas"/>
              {layers.filter(layer => layer.visible).map((layer, index) => <div key={layer.id}
                className={`watermark-preview ${layer.id === selectedLayerId ? "layer-selected" : "layer-passive"}`}
                style={{ left: `${layer.x * 100}%`, top: `${layer.y * 100}%`, opacity: layer.opacity, transform: `translate(-50%,-50%) rotate(${layer.rotation}deg) scale(${layer.scale})`, color: layer.color, fontSize: `${Math.max(1, layer.fontSize * 1.25 * previewScale)}px`, zIndex: index + 1 }}
                onPointerDown={() => setSelectedLayerId(layer.id)}>
                {layer.kind === "text" ? (layer.text || "YOUR WATERMARK") : (layer.imageBytes && layer.imageType ? <img style={{ maxWidth: `${Math.min(220, 180 * 1.25 * previewScale)}px`, maxHeight: `${160 * 1.25 * previewScale}px` }} src={getLayerImageUrl(layer.imageBytes, layer.imageType)} alt={layer.name}/> : <span className="image-preview">{layer.name}</span>)}
              </div>)}
            </div>
          </div>
          <div className="preview-footer"><span><MousePointer2 size={13}/> Drag the watermark to reposition it</span><span>PDF PREVIEW <i/> {Math.round(zoom * 100)}%</span></div>
        </section>

        <aside className={`right-panel ${mobilePanel === "design" ? "mobile-visible" : ""}`}>
          <div className="right-title"><div><div className="panel-kicker">CREATIVE CONTROLS</div><h2>Watermark designer</h2><p>Make it unmistakably yours.</p></div><button className="reset-button" title="Reset all design settings" onClick={resetDesign}><RotateCcw size={14}/> Reset</button></div>
          <div className="layer-manager">
            <div className="layer-manager-heading"><div><strong>Layers</strong><small>{layers.length} design layers</small></div><div className="layer-add-actions"><button onClick={() => addLayer("text")} title="Add text layer">+ T</button><button onClick={() => addLayer("image")} title="Add image layer"><ImagePlus size={14}/> +</button></div></div>
            <div className="layer-list">{layers.map((layer, index) => <div key={layer.id} className={`layer-row ${selectedLayerId === layer.id ? "selected" : ""}`}>
              <button className="layer-select" onClick={() => setSelectedLayerId(layer.id)}><span className="layer-kind">{layer.kind === "text" ? "T" : <ImagePlus size={13}/>}</span><span><strong>{layer.name}</strong><small>{layer.kind === "text" ? (layer.text || "Empty text") : "Image watermark"}</small></span></button>
              <div className="layer-actions">
                <button title={layer.visible ? "Hide layer" : "Show layer"} onClick={() => setLayers(current => current.map(item => item.id === layer.id ? { ...item, visible: !item.visible } : item))}>{layer.visible ? "◉" : "○"}</button>
                <button title="Move layer up" disabled={index === layers.length - 1} onClick={() => moveLayer(layer.id, 1)}>↑</button>
                <button title="Move layer down" disabled={index === 0} onClick={() => moveLayer(layer.id, -1)}>↓</button>
                <button title="Duplicate layer" onClick={() => duplicateLayer(layer)}>＋</button>
                <button title="Delete layer" onClick={() => removeLayer(layer.id)}>×</button>
              </div>
            </div>)}</div>
          </div>
          <div className="segmented"><button className={settings.kind === "text" ? "active" : ""} onClick={() => update("kind", "text")}><span>T</span> Text watermark</button><button className={settings.kind === "image" ? "active" : ""} onClick={() => update("kind", "image")}><ImagePlus size={15}/> Image logo</button></div>

          {settings.kind === "text" ? <div className="control-section">
            <div className="section-heading"><span>01</span><div><strong>Watermark content</strong><small>What should appear on the page?</small></div></div>
            <label className="field-label" htmlFor="watermark-text">YOUR TEXT</label><input id="watermark-text" className="text-input" value={settings.text} maxLength={120} onChange={e => update("text", e.target.value)} placeholder="Type your watermark…"/>
            <div className="preset-row">{["CONFIDENTIAL", "DRAFT", "DO NOT COPY"].map(t => <button key={t} className={settings.text === t ? "selected" : ""} onClick={() => update("text", t)}>{t}</button>)}</div>
            <div className="field-grid"><div><label className="field-label" htmlFor="watermark-color">COLOR</label><div className="color-control"><input id="watermark-color" type="color" value={settings.color} onChange={e => update("color", e.target.value)}/><span>{settings.color.toUpperCase()}</span></div></div><div><label className="field-label" htmlFor="watermark-size">FONT SIZE</label><input id="watermark-size" className="text-input" type="number" min="8" max="160" value={settings.fontSize} onChange={e => update("fontSize", Math.max(8, Math.min(160, Number(e.target.value) || 8)))}/></div></div>
          </div> : <div className="control-section">
            <div className="section-heading"><span>01</span><div><strong>Brand image</strong><small>Use a transparent logo for best results.</small></div></div>
            {imageUrl ? <div className="image-ready"><img src={imageUrl} alt="Selected watermark logo"/><span><Check size={13}/> Image ready</span></div> : null}
            <button className="image-upload" onClick={() => imageRef.current?.click()}><ImagePlus size={18}/><span>{settings.imageBytes?.length ? "Replace image" : "Choose PNG or JPEG"}</span><ArrowRight size={14}/></button>
            <p className="hint">PNG transparency supported · Max 15 MB</p>
          </div>}

          <div className="control-section">
            <div className="section-heading"><span>02</span><div><strong>Appearance</strong><small>Fine-tune the visual treatment.</small></div></div>
            <Slider label="Opacity" value={settings.opacity} min={.05} max={1} step={.01} display={`${Math.round(settings.opacity * 100)}%`} onChange={v => update("opacity", v)}/>
            <Slider label="Rotation" value={settings.rotation} min={-180} max={180} step={1} display={`${settings.rotation}°`} onChange={v => update("rotation", v)}/>
            <Slider label="Scale" value={settings.scale} min={.25} max={2.5} step={.05} display={`${settings.scale.toFixed(2)}×`} onChange={v => update("scale", v)}/>
          </div>

          <div className="control-section">
            <div className="section-heading"><span>03</span><div><strong>Position & alignment</strong><small>Choose a point or drag on the page.</small></div></div>
            <div className="position-layout"><div className="position-pad" role="group" aria-label="Watermark position">
              {[0, .5, 1].flatMap(y => [0, .5, 1].map(x => <button key={`${x}-${y}`} className={Math.abs(settings.x - x) < .01 && Math.abs(settings.y - y) < .01 ? "active" : ""} onClick={() => setPosition(x, y)} aria-label={`Place watermark ${y === 0 ? "top" : y === 1 ? "bottom" : "middle"} ${x === 0 ? "left" : x === 1 ? "right" : "center"}`}/>))}
            </div><div className="position-values"><span>X <strong>{Math.round(settings.x * 100)}%</strong></span><span>Y <strong>{Math.round(settings.y * 100)}%</strong></span></div></div>
            <Slider label="Horizontal" value={settings.x} min={0} max={1} step={.01} display={`${Math.round(settings.x * 100)}%`} onChange={v => update("x", v)}/>
            <Slider label="Vertical" value={settings.y} min={0} max={1} step={.01} display={`${Math.round(settings.y * 100)}%`} onChange={v => update("y", v)}/>
          </div>

          <div className="control-section">
            <div className="section-heading"><span>04</span><div><strong>Apply watermark</strong><small>Choose which pages receive your design.</small></div></div>
            <label className={`scope-option ${scope === "all" ? "active" : ""}`}><input type="radio" checked={scope === "all"} onChange={() => setScope("all")}/><span><strong>All pages</strong><small>Apply to all {document.pageCount} pages</small></span><span className="scope-check"><Check size={13}/></span></label>
            <label className={`scope-option ${scope === "current" ? "active" : ""}`}><input type="radio" checked={scope === "current"} onChange={() => setScope("current")}/><span><strong>Current page only</strong><small>Apply to page {page}</small></span><span className="scope-check"><Check size={13}/></span></label>
          </div>
          <div className="export-card"><div><span className="export-lock"><LockKeyhole size={14}/></span><span><strong>Private export</strong><small>Your PDF never leaves this device.</small></span></div><button className="button primary export-wide" onClick={exportPdf} disabled={busy}><ArrowDownToLine size={16}/>{busy ? "Preparing PDF…" : "Export watermarked PDF"}</button></div>
        </aside>
      </div>
    </>}

    {error && <div className="toast" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={14}/></button></div>}
    <input ref={fileRef} hidden type="file" accept="application/pdf,.pdf" onChange={e => void loadFile(e.target.files?.[0])}/>
    <input ref={imageRef} hidden type="file" accept="image/png,image/jpeg" onChange={e => void loadWatermarkImage(e.target.files?.[0])}/>
  </main>;
}

const layerImageCache = new WeakMap<Uint8Array, string>();
function getLayerImageUrl(bytes: Uint8Array, type: "png" | "jpg") {
  const cached = layerImageCache.get(bytes);
  if (cached) return cached;
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: type === "png" ? "image/png" : "image/jpeg" }));
  layerImageCache.set(bytes, url);
  return url;
}

function Slider({ label, value, min, max, step, display, onChange }: { label: string; value: number; min: number; max: number; step: number; display: string; onChange: (v: number) => void }) {
  return <div className="slider-control"><div><label>{label}</label><output>{display}</output></div><input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))}/></div>;
}
