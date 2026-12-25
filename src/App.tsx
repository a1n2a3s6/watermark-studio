import { useEffect, useRef, useState } from "react";
import { Download, FileText, ImagePlus, LockKeyhole, MousePointer2, RotateCcw, ShieldCheck, Upload, X } from "lucide-react";
import { exportWatermarkedPdf, inspectPdf, renderPage, safePdfName } from "./pdf/engine";
import type { LoadedPdf } from "./pdf/engine";
import type { ApplyScope, WatermarkSettings } from "./types";

const initial: WatermarkSettings = { kind:"text", text:"CONFIDENTIAL", color:"#777777", fontSize:42, opacity:.22, rotation:-35, scale:1, x:.5, y:.52 };

export default function App() {
  const [document,setDocument] = useState<LoadedPdf|null>(null);
  const [page,setPage] = useState(1);
  const [settings,setSettings] = useState<WatermarkSettings>(initial);
  const [scope,setScope] = useState<ApplyScope>("all");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [imageUrl,setImageUrl] = useState<string|null>(null);
  const [dragging,setDragging] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!settings.imageBytes || !settings.imageType) { setImageUrl(null); return; }
    const url = URL.createObjectURL(new Blob([settings.imageBytes as BlobPart], { type: settings.imageType === "png" ? "image/png" : "image/jpeg" }));
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [settings.imageBytes, settings.imageType]);

  useEffect(() => {
    if (!document || !canvasRef.current) return;
    let active=true;
    renderPage(document.bytes,page,canvasRef.current).catch((e:unknown)=>{if(active)setError(e instanceof Error?e.message:"Could not render this page.");});
    return ()=>{active=false;};
  },[document,page]);

  async function loadFile(file?:File) {
    if(!file)return;
    setError("");setBusy(true);
    try { const loaded=await inspectPdf(file);setDocument(loaded);setPage(1); }
    catch(e){setError(e instanceof Error?e.message:"Could not open this PDF.");}
    finally{setBusy(false);}
  }
  async function loadWatermarkImage(file?:File) {
    if(!file)return;
    const type=file.type==="image/png"?"png":file.type==="image/jpeg"?"jpg":null;
    if(!type){setError("Use a PNG or JPEG watermark image.");return;}
    const bytes=new Uint8Array(await file.arrayBuffer());
    setSettings(s=>({...s,kind:"image",imageBytes:bytes,imageType:type}));setError("");
  }
  async function exportPdf() {
    if(!document)return;
    setBusy(true);setError("");
    try {
      const blob=await exportWatermarkedPdf(document.bytes,settings,scope,page,document.fileName);
      const url=URL.createObjectURL(blob);
      const anchor=window.document.createElement("a");
      anchor.href=url;anchor.download=safePdfName(document.fileName);anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(e){setError(e instanceof Error?e.message:"Export failed.");}
    finally{setBusy(false);}
  }
  const update=<K extends keyof WatermarkSettings>(key:K,value:WatermarkSettings[K])=>setSettings(s=>({...s,[key]:value}));

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">W</span><span>watermark<span className="brand-light">studio</span><small>PDF WORKSPACE</small></span></a>
      <div className="top-actions"><span className="privacy"><LockKeyhole size={14}/> Local processing</span><button className="button primary" onClick={exportPdf} disabled={!document||busy}><Download size={16}/>{busy?"Working…":"Export PDF"}</button></div>
    </header>
    {!document ? <section className="welcome">
      <div className="eyebrow"><span className="eyebrow-dot"/> PRIVATE PDF WORKSPACE</div>
      <h1>Your documents.<br/><em>Your mark.</em></h1>
      <p className="intro">A precise, considered way to watermark PDFs. Design your mark, place it with intention, and export without sending your document to a server.</p>
      <button className="dropzone" onClick={()=>fileRef.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void loadFile(e.dataTransfer.files[0]);}}>
        <span className="upload-icon"><Upload size={22}/></span><strong>Drop a PDF to begin</strong><span>or browse files on your device</span><small>PDF documents · processed locally in this browser</small>
      </button>
      <div className="trust-row"><span><ShieldCheck size={15}/> No document upload</span><span><FileText size={15}/> Original vector content preserved</span></div>
      <footer>Created with care by <a href="https://anasalhelaly.com" target="_blank" rel="noreferrer">Anas Alhelaly</a></footer>
    </section> : <>
      <div className="document-bar"><div className="file-ident"><FileText size={17}/><span>{document.fileName}</span><small>{document.pageCount} pages</small></div><button className="icon-button" title="Close document" onClick={()=>{setDocument(null);setError("");}}><X size={17}/></button></div>
      <div className="workspace">
        <aside className="left-panel">
          <div className="panel-heading">DOCUMENT</div>
          <div className="doc-card"><div className="doc-icon"><FileText size={20}/></div><div><strong>{document.fileName}</strong><small>{document.pageCount} pages · PDF</small></div></div>
          <div className="panel-heading pages-heading">PAGES <span>{page} / {document.pageCount}</span></div>
          <div className="page-nav"><button className="button subtle" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button><button className="button subtle" disabled={page>=document.pageCount} onClick={()=>setPage(p=>p+1)}>Next</button></div>
          <label className="field-label">Go to page</label><input className="text-input" type="number" min="1" max={document.pageCount} value={page} onChange={e=>setPage(Math.max(1,Math.min(document.pageCount,Number(e.target.value)||1)))}/>
          <div className="panel-note"><LockKeyhole size={14}/> Your PDF stays in this browser session.</div>
        </aside>
        <section className="preview-area">
          <div className="preview-toolbar"><span><MousePointer2 size={14}/> LIVE PREVIEW</span><span>PAGE {page} OF {document.pageCount}</span></div>
          <div className="paper-stage"><div className="paper-wrap"
            onPointerDown={e=>{if((e.target as HTMLElement).closest(".watermark-preview")){e.currentTarget.setPointerCapture(e.pointerId);setDragging(true);}}}
            onPointerMove={e=>{if(!dragging)return;const rect=e.currentTarget.getBoundingClientRect();update("x",Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width)));update("y",Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height)));}}
            onPointerUp={()=>setDragging(false)} onPointerCancel={()=>setDragging(false)}>
            <canvas ref={canvasRef} className="pdf-canvas"/>
            <div className="watermark-preview" style={{left:`${settings.x*100}%`,top:`${settings.y*100}%`,opacity:settings.opacity,transform:`translate(-50%,-50%) rotate(${settings.rotation}deg) scale(${settings.scale})`,color:settings.color,fontSize:`${Math.max(12,settings.fontSize*.55)}px`}}>
              {settings.kind==="text"?settings.text:(imageUrl?<img src={imageUrl} alt="Watermark preview"/>:<span className="image-preview">Choose an image</span>)}
            </div>
          </div></div>
          <div className="preview-footer"><span>Preview is a positioning guide; export uses PDF page coordinates.</span><span>100%</span></div>
        </section>
        <aside className="right-panel">
          <div className="right-title"><div><div className="panel-heading">WATERMARK DESIGNER</div><h2>Make it yours.</h2></div><button className="icon-button" title="Reset settings" onClick={()=>setSettings(initial)}><RotateCcw size={16}/></button></div>
          <div className="segmented"><button className={settings.kind==="text"?"active":""} onClick={()=>update("kind","text")}>Text</button><button className={settings.kind==="image"?"active":""} onClick={()=>update("kind","image")}>Image</button></div>
          {settings.kind==="text"?<div className="control-section">
            <label className="field-label">WATERMARK TEXT</label><input className="text-input" value={settings.text} maxLength={120} onChange={e=>update("text",e.target.value)}/>
            <div className="preset-row">{["CONFIDENTIAL","DRAFT","DO NOT COPY"].map(t=><button key={t} onClick={()=>update("text",t)}>{t}</button>)}</div>
            <div className="field-grid"><div><label className="field-label">COLOR</label><input className="color-input" type="color" value={settings.color} onChange={e=>update("color",e.target.value)}/></div><div><label className="field-label">FONT SIZE</label><input className="text-input" type="number" min="8" max="160" value={settings.fontSize} onChange={e=>update("fontSize",Number(e.target.value))}/></div></div>
          </div>:<div className="control-section"><label className="field-label">IMAGE WATERMARK</label><button className="image-upload" onClick={()=>imageRef.current?.click()}><ImagePlus size={18}/><span>{settings.imageBytes?.length?"Replace image":"Choose PNG or JPEG"}</span></button><p className="hint">Transparent PNG logos are supported.</p></div>}
          <div className="control-section"><div className="section-title">Appearance <span>01</span></div>
            <Slider label="Opacity" value={settings.opacity} min={.05} max={1} step={.01} display={`${Math.round(settings.opacity*100)}%`} onChange={v=>update("opacity",v)}/>
            <Slider label="Rotation" value={settings.rotation} min={-180} max={180} step={1} display={`${settings.rotation}°`} onChange={v=>update("rotation",v)}/>
            <Slider label="Scale" value={settings.scale} min={.25} max={2.5} step={.05} display={`${settings.scale.toFixed(2)}×`} onChange={v=>update("scale",v)}/>
          </div>
          <div className="control-section"><div className="section-title">Position <span>02</span></div>
            <Slider label="Horizontal" value={settings.x} min={0} max={1} step={.01} display={`${Math.round(settings.x*100)}%`} onChange={v=>update("x",v)}/>
            <Slider label="Vertical" value={settings.y} min={0} max={1} step={.01} display={`${Math.round(settings.y*100)}%`} onChange={v=>update("y",v)}/>
            <div className="align-row"><button onClick={()=>{update("x",.5);update("y",.5);}}>Center on page</button><button onClick={()=>{update("x",.5);update("y",.15);}}>Top center</button></div>
          </div>
          <div className="control-section"><div className="section-title">Apply to <span>03</span></div>
            <label className="radio-line"><input type="radio" checked={scope==="all"} onChange={()=>setScope("all")}/> Every page <small>{document.pageCount} pages</small></label>
            <label className="radio-line"><input type="radio" checked={scope==="current"} onChange={()=>setScope("current")}/> Current page <small>Page {page}</small></label>
          </div>
          <button className="button primary export-wide" onClick={exportPdf} disabled={busy}><Download size={16}/> Export watermarked PDF</button>
        </aside>
      </div>
    </>}
    {error&&<div className="toast" role="alert">{error}<button onClick={()=>setError("")}><X size={14}/></button></div>}
    <input ref={fileRef} hidden type="file" accept="application/pdf,.pdf" onChange={e=>void loadFile(e.target.files?.[0])}/>
    <input ref={imageRef} hidden type="file" accept="image/png,image/jpeg" onChange={e=>void loadWatermarkImage(e.target.files?.[0])}/>
  </main>;
}
function Slider({label,value,min,max,step,display,onChange}:{label:string;value:number;min:number;max:number;step:number;display:string;onChange:(v:number)=>void}) {
  return <div className="slider-control"><div><label>{label}</label><output>{display}</output></div><input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))}/></div>;
}