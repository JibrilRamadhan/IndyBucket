import React, { useState, useRef, useCallback, useEffect } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Check, ChevronsRight } from 'lucide-react';

// ─── Constants ───────────────────────────────────────────────────────────────
/** Lebar frame crop yang ditampilkan di layar (px) */
const FRAME_W = 360;
/** Tinggi frame crop: rasio 4:5 */
const FRAME_H = 450;
/** Resolusi output gambar yang dicrop */
const OUT_W = 1200;
const OUT_H = 1500;

// ─── Types ────────────────────────────────────────────────────────────────────
export interface CropResult {
  file: File;
  preview: string;
}

interface Props {
  /** File gambar yang akan dicrop */
  file: File;
  /** Indeks dalam antrian (1-based) */
  fileIndex: number;
  /** Total file dalam antrian */
  totalFiles: number;
  /** Dipanggil ketika user selesai crop */
  onDone: (result: CropResult) => void;
  /** Dipanggil ketika user skip (pakai gambar asli tanpa crop) */
  onSkip: () => void;
}

// ─── Helper ───────────────────────────────────────────────────────────────────
function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function clampOffset(
  x: number,
  y: number,
  zoom: number,
  imgW: number,
  imgH: number
) {
  const scaledW = imgW * zoom;
  const scaledH = imgH * zoom;
  const maxX = Math.max(0, (scaledW - FRAME_W) / 2);
  const maxY = Math.max(0, (scaledH - FRAME_H) / 2);
  return { x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function ImageCropModal({
  file,
  fileIndex,
  totalFiles,
  onDone,
  onSkip,
}: Props) {
  const [imgSrc, setImgSrc] = useState('');
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [cropping, setCropping] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragOrigin = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  // Load file
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Hitung zoom minimum (gambar harus menutupi seluruh frame)
  const minZoom =
    imgSize.w > 0
      ? Math.max(FRAME_W / imgSize.w, FRAME_H / imgSize.h)
      : 1;
  const maxZoom = minZoom * 4;

  const applyZoom = useCallback(
    (z: number, ox = offset.x, oy = offset.y) => {
      const clamped = clamp(z, minZoom, maxZoom);
      const newOff = clampOffset(ox, oy, clamped, imgSize.w, imgSize.h);
      setZoom(clamped);
      setOffset(newOff);
    },
    [minZoom, maxZoom, offset, imgSize]
  );

  // Saat gambar selesai load → set ukuran & hitung zoom awal
  const handleImgLoad = () => {
    const img = imgRef.current;
    if (!img) return;
    const { naturalWidth: w, naturalHeight: h } = img;
    setImgSize({ w, h });
    const initZoom = Math.max(FRAME_W / w, FRAME_H / h);
    setZoom(initZoom);
    setOffset({ x: 0, y: 0 });
  };

  // ─── Mouse drag ──────────────────────────────────────────────────────────
  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    dragOrigin.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - dragOrigin.current.x;
      const dy = e.clientY - dragOrigin.current.y;
      const newOff = clampOffset(
        dragOrigin.current.ox + dx,
        dragOrigin.current.oy + dy,
        zoom,
        imgSize.w,
        imgSize.h
      );
      setOffset(newOff);
    },
    [isDragging, zoom, imgSize]
  );

  const onMouseUp = () => setIsDragging(false);

  // ─── Touch drag ──────────────────────────────────────────────────────────
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    setIsDragging(true);
    dragOrigin.current = { x: t.clientX, y: t.clientY, ox: offset.x, oy: offset.y };
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const t = e.touches[0];
    const dx = t.clientX - dragOrigin.current.x;
    const dy = t.clientY - dragOrigin.current.y;
    const newOff = clampOffset(
      dragOrigin.current.ox + dx,
      dragOrigin.current.oy + dy,
      zoom,
      imgSize.w,
      imgSize.h
    );
    setOffset(newOff);
  };

  // ─── Scroll to zoom ──────────────────────────────────────────────────────
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    applyZoom(zoom - e.deltaY * 0.002);
  };

  // ─── Reset ───────────────────────────────────────────────────────────────
  const handleReset = () => {
    setZoom(minZoom);
    setOffset({ x: 0, y: 0 });
  };

  // ─── Crop & export ───────────────────────────────────────────────────────
  const handleCrop = () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !imgSize.w) return;

    setCropping(true);
    canvas.width = OUT_W;
    canvas.height = OUT_H;
    const ctx = canvas.getContext('2d')!;

    // Hitung area sumber dari gambar asli yang terlihat di frame
    const scaledW = imgSize.w * zoom;
    const scaledH = imgSize.h * zoom;
    const srcX = (scaledW / 2 - FRAME_W / 2 - offset.x) / zoom;
    const srcY = (scaledH / 2 - FRAME_H / 2 - offset.y) / zoom;
    const srcW = FRAME_W / zoom;
    const srcH = FRAME_H / zoom;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, OUT_W, OUT_H);
    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, OUT_W, OUT_H);

    canvas.toBlob(
      (blob) => {
        if (!blob) { setCropping(false); return; }
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        const croppedFile = new File([blob], `${baseName}_crop.webp`, {
          type: 'image/webp',
          lastModified: Date.now(),
        });
        const preview = canvas.toDataURL('image/webp', 0.85);
        setCropping(false);
        onDone({ file: croppedFile, preview });
      },
      'image/webp',
      0.9
    );
  };

  // ─── Zoom slider percentage ───────────────────────────────────────────────
  const zoomPct = imgSize.w > 0
    ? Math.round(((zoom - minZoom) / (maxZoom - minZoom)) * 100)
    : 0;

  return (
    <div style={s.overlay}>
      <div style={s.modal}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h3 style={s.title}>✂️ Crop Foto</h3>
            <p style={s.subtitle}>
              {fileIndex} / {totalFiles} — <span style={{ color: '#9ca3af' }}>{file.name}</span>
            </p>
          </div>
          <div style={s.headerBadge}>Rasio 4:5</div>
        </div>

        {/* Instruksi */}
        <p style={s.hint}>
          🖱️ Drag untuk geser · Scroll / slider untuk zoom
        </p>

        {/* Frame crop */}
        <div style={s.frameWrap}>
          {/* Area drag */}
          <div
            style={{
              ...s.dragArea,
              cursor: isDragging ? 'grabbing' : 'grab',
            }}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseUp}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={() => setIsDragging(false)}
            onWheel={onWheel}
          >
            {imgSrc && (
              <img
                ref={imgRef}
                src={imgSrc}
                alt="crop preview"
                onLoad={handleImgLoad}
                draggable={false}
                style={{
                  // Kunci ke ukuran natural gambar
                  position: 'absolute',
                  width: imgSize.w > 0 ? imgSize.w : 'auto',
                  height: imgSize.h > 0 ? imgSize.h : 'auto',
                  // Harus override max-width dari Tailwind global CSS
                  maxWidth: 'none',
                  maxHeight: 'none',
                  left: '50%',
                  top: '50%',
                  // Pisahkan panning (translate) dan zoom (scale) agar tidak saling pengaruhi
                  // translate dulu ke tengah + offset panning, lalu scale dari titik tengah gambar
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
                  transformOrigin: 'center center',
                  userSelect: 'none',
                  pointerEvents: 'none',
                }}
              />
            )}
          </div>

          {/* Overlay mask — area di luar frame (4 sisi) */}
          {/* Top */}
          <div style={{ ...s.mask, top: 0, left: 0, right: 0, height: 0 }} />
          {/* Bottom */}
          <div style={{ ...s.mask, bottom: 0, left: 0, right: 0, height: 0 }} />
          {/* Frame border */}
          <div style={s.frameBorder} />
          {/* Grid lines (rule of thirds) */}
          <div style={{ ...s.gridLine, left: '33.33%', top: 0, bottom: 0, width: 1 }} />
          <div style={{ ...s.gridLine, left: '66.66%', top: 0, bottom: 0, width: 1 }} />
          <div style={{ ...s.gridLine, top: '33.33%', left: 0, right: 0, height: 1 }} />
          <div style={{ ...s.gridLine, top: '66.66%', left: 0, right: 0, height: 1 }} />
          {/* Corner handles */}
          {[
            { top: -2, left: -2 },
            { top: -2, right: -2 },
            { bottom: -2, left: -2 },
            { bottom: -2, right: -2 },
          ].map((pos, i) => (
            <div key={i} style={{ ...s.corner, ...pos }} />
          ))}
        </div>

        {/* Zoom controls */}
        <div style={s.zoomRow}>
          <button
            style={s.zoomBtn}
            onClick={() => applyZoom(zoom - (maxZoom - minZoom) * 0.05)}
            title="Zoom out"
          >
            <ZoomOut size={16} />
          </button>
          <div style={s.sliderWrap}>
            <input
              type="range"
              min={0}
              max={100}
              value={zoomPct}
              onChange={e => {
                const pct = Number(e.target.value) / 100;
                applyZoom(minZoom + pct * (maxZoom - minZoom));
              }}
              style={s.slider}
            />
            <span style={s.zoomLabel}>{Math.round(zoom * 100 / minZoom)}%</span>
          </div>
          <button
            style={s.zoomBtn}
            onClick={() => applyZoom(zoom + (maxZoom - minZoom) * 0.05)}
            title="Zoom in"
          >
            <ZoomIn size={16} />
          </button>
          <button
            style={{ ...s.zoomBtn, marginLeft: '8px' }}
            onClick={handleReset}
            title="Reset"
          >
            <RotateCcw size={15} />
          </button>
        </div>

        {/* Action buttons */}
        <div style={s.actions}>
          <button style={s.btnSkip} onClick={onSkip}>
            <ChevronsRight size={15} />
            Skip (tanpa crop)
          </button>
          <button
            style={{ ...s.btnCrop, opacity: cropping ? 0.7 : 1 }}
            onClick={handleCrop}
            disabled={cropping || !imgSize.w}
          >
            {cropping ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</span>
                Memproses...
              </span>
            ) : (
              <><Check size={15} /> Selesai Crop</>
            )}
          </button>
        </div>

        {/* Hidden canvas untuk export */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </div>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed', inset: 0, zIndex: 200,
    background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '16px',
  },
  modal: {
    background: '#fff', borderRadius: '20px', padding: '24px',
    width: '100%', maxWidth: '460px',
    boxShadow: '0 25px 50px rgba(0,0,0,0.3)',
    fontFamily: "'Inter','Segoe UI',sans-serif",
    display: 'flex', flexDirection: 'column', gap: '14px',
  },
  header: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
  },
  title: { fontSize: '18px', fontWeight: '700', color: '#1f2937', margin: 0 },
  subtitle: { fontSize: '12px', color: '#6b7280', marginTop: '4px' },
  headerBadge: {
    background: 'linear-gradient(135deg,#fdf2f8,#f3e8ff)',
    border: '1px solid #f9a8d4', color: '#be185d',
    padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '600',
  },
  hint: {
    fontSize: '12px', color: '#9ca3af', margin: 0,
    background: '#f9fafb', padding: '8px 12px', borderRadius: '8px',
  },
  frameWrap: {
    position: 'relative',
    width: `${FRAME_W}px`,
    height: `${FRAME_H}px`,
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: '8px',
    background: '#111',
  },
  dragArea: {
    position: 'absolute', inset: 0, overflow: 'hidden',
  },
  mask: {
    position: 'absolute', background: 'transparent', pointerEvents: 'none',
  },
  frameBorder: {
    position: 'absolute', inset: 0, border: '2px solid rgba(255,255,255,0.8)',
    borderRadius: '8px', pointerEvents: 'none', zIndex: 2,
  },
  gridLine: {
    position: 'absolute', background: 'rgba(255,255,255,0.2)', pointerEvents: 'none', zIndex: 2,
  },
  corner: {
    position: 'absolute', width: '18px', height: '18px',
    border: '3px solid #ec4899', borderRadius: '2px',
    pointerEvents: 'none', zIndex: 3,
  },
  zoomRow: {
    display: 'flex', alignItems: 'center', gap: '8px',
  },
  zoomBtn: {
    width: '34px', height: '34px', borderRadius: '8px',
    border: '1px solid #e5e7eb', background: '#f9fafb',
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: '#374151', flexShrink: 0,
  },
  sliderWrap: {
    flex: 1, display: 'flex', alignItems: 'center', gap: '8px',
  },
  slider: {
    flex: 1, height: '4px', accentColor: '#ec4899', cursor: 'pointer',
  },
  zoomLabel: {
    fontSize: '11px', color: '#6b7280', fontWeight: '600',
    minWidth: '36px', textAlign: 'right',
  },
  actions: {
    display: 'flex', gap: '10px', justifyContent: 'flex-end',
  },
  btnSkip: {
    padding: '10px 18px', border: '1px solid #e5e7eb', background: '#fff',
    color: '#6b7280', borderRadius: '10px', cursor: 'pointer',
    fontWeight: '500', fontSize: '13px',
    display: 'flex', alignItems: 'center', gap: '6px',
  },
  btnCrop: {
    padding: '10px 22px',
    background: 'linear-gradient(135deg,#ec4899,#8b5cf6)',
    color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer',
    fontWeight: '600', fontSize: '13px', boxShadow: '0 4px 14px rgba(236,72,153,0.4)',
    display: 'flex', alignItems: 'center', gap: '6px',
  },
};
