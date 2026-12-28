import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';

const FRAME_WIDTH = 1200;
const FRAME_HEIGHT = 675;

type Point = { x: number; y: number };

interface CoverImageCropperProps {
  file: File;
  onCancel: () => void;
  onConfirm: (file: File) => Promise<void>;
}

function clampOffset(offset: Point, bitmap: ImageBitmap, zoom: number): Point {
  const scale = Math.max(FRAME_WIDTH / bitmap.width, FRAME_HEIGHT / bitmap.height) * zoom;
  const maxX = Math.max(0, (bitmap.width * scale - FRAME_WIDTH) / 2);
  const maxY = Math.max(0, (bitmap.height * scale - FRAME_HEIGHT) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, offset.x)),
    y: Math.max(-maxY, Math.min(maxY, offset.y)),
  };
}

function drawCover(canvas: HTMLCanvasElement, bitmap: ImageBitmap, zoom: number, offset: Point) {
  const context = canvas.getContext('2d');
  if (!context) return;
  context.fillStyle = '#171717';
  context.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
  const scale = Math.max(FRAME_WIDTH / bitmap.width, FRAME_HEIGHT / bitmap.height) * zoom;
  const width = bitmap.width * scale;
  const height = bitmap.height * scale;
  const x = (FRAME_WIDTH - width) / 2 + offset.x;
  const y = (FRAME_HEIGHT - height) / 2 + offset.y;
  context.drawImage(bitmap, x, y, width, height);
}

export default function CoverImageCropper({ file, onCancel, onConfirm }: CoverImageCropperProps) {
  const thumb = useRef<HTMLCanvasElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [cropError, setCropError] = useState('');

  useEffect(() => {
    let active = true;
    let loaded: ImageBitmap | null = null;
    createImageBitmap(file).then(image => {
      loaded = image;
      if (active) setBitmap(image);
      else image.close();
    }).catch(() => { if (active) setLoadError(true); });
    return () => {
      active = false;
      loaded?.close();
    };
  }, [file]);

  useEffect(() => {
    if (!bitmap || !canvasRef.current) return;
    const frame = requestAnimationFrame(() => {
      if (canvasRef.current) {
        drawCover(canvasRef.current, bitmap, zoom, offset);
        const cropWidth = FRAME_HEIGHT * 4 / 3;
        thumb.current?.getContext('2d')?.drawImage(canvasRef.current, (FRAME_WIDTH - cropWidth) / 2, 0, cropWidth, FRAME_HEIGHT, 120, 0, 96, 72);
        thumb.current?.getContext('2d')?.drawImage(canvasRef.current, 0, 5, 112, 63);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [bitmap, zoom, offset]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  const changeZoom = (value: number) => {
    const nextZoom = Math.max(1, Math.min(4, value));
    setZoom(nextZoom);
    if (bitmap) setOffset(current => clampOffset(current, bitmap, nextZoom));
  };

  const moveCrop = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || drag.id !== event.pointerId || !canvas || !bitmap) return;
    const bounds = canvas.getBoundingClientRect();
    const dx = (event.clientX - drag.x) * FRAME_WIDTH / bounds.width;
    const dy = (event.clientY - drag.y) * FRAME_HEIGHT / bounds.height;
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY };
    setOffset(current => clampOffset({ x: current.x + dx, y: current.y + dy }, bitmap, zoom));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    if (!bitmap) return;
    const step = event.shiftKey ? 48 : 16;
    const directions: Record<string, Point> = {
      ArrowLeft: { x: step, y: 0 }, ArrowRight: { x: -step, y: 0 },
      ArrowUp: { x: 0, y: step }, ArrowDown: { x: 0, y: -step },
    };
    const delta = directions[event.key];
    if (delta) {
      event.preventDefault();
      setOffset(current => clampOffset({ x: current.x + delta.x, y: current.y + delta.y }, bitmap, zoom));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setOffset({ x: 0, y: 0 });
      setZoom(1);
    }
  };

  const confirmCrop = async () => {
    if (!bitmap || !canvasRef.current) return;
    setBusy(true);
    setCropError('');
    try {
      const output = document.createElement('canvas');
      output.width = FRAME_WIDTH;
      output.height = FRAME_HEIGHT;
      drawCover(output, bitmap, zoom, offset);
      const blob = await new Promise<Blob>((resolve, reject) => {
        output.toBlob(result => result ? resolve(result) : reject(new Error('Não foi possível preparar o recorte.')), 'image/jpeg', 0.92);
      });
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9_-]+/gi, '-').slice(0, 80) || 'capa';
      await onConfirm(new File([blob], `${baseName}-capa.jpg`, { type: 'image/jpeg', lastModified: Date.now() }));
    } catch (error) {
      setCropError(error instanceof Error && error.message ? error.message : 'Não foi possível aplicar o enquadramento. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-black/70 p-3 sm:p-6" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="cover-crop-title" className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
        <header className="flex items-start justify-between gap-4 border-b border-border px-4 py-3 sm:px-6 sm:py-4">
          <div>
            <h2 id="cover-crop-title" className="text-lg font-semibold">Enquadrar imagem de capa</h2>
            <p className="mt-1 text-sm text-secondary">Arraste a imagem e ajuste o zoom. A capa será salva no formato horizontal 16:9.</p>
          </div>
          <button type="button" onClick={onCancel} disabled={busy} aria-label="Fechar enquadramento" className="rounded-md p-2 text-secondary hover:bg-background hover:text-primary disabled:opacity-50"><X className="h-5 w-5" /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-6">
          <div className="overflow-hidden rounded-md border border-border bg-[#171717]">
            {loadError ? <div role="alert" className="flex aspect-video items-center justify-center px-4 text-center text-sm text-white">Não foi possível abrir esta imagem para enquadramento.</div>
              : <canvas
                ref={canvasRef}
                width={FRAME_WIDTH}
                height={FRAME_HEIGHT}
                aria-label="Prévia da capa. Arraste para reposicionar; use as setas do teclado para ajustes finos."
                tabIndex={0}
                onKeyDown={handleKeyDown}
                onPointerDown={event => {
                  if (!bitmap || busy) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
                }}
                onPointerMove={moveCrop}
                onPointerUp={event => { if (dragRef.current?.id === event.pointerId) dragRef.current = null; }}
                onPointerCancel={() => { dragRef.current = null; }}
                className={`block aspect-video w-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-primary ${bitmap ? 'cursor-grab active:cursor-grabbing' : 'opacity-0'}`}
              />}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-secondary">
              <canvas ref={thumb} width={216} height={72} aria-label="Destaque e miniatura" /> Destaque e miniatura
            </div>
            <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
            <button type="button" onClick={() => changeZoom(zoom - 0.1)} disabled={!bitmap || zoom <= 1 || busy} aria-label="Diminuir zoom" className="grid h-11 w-11 place-items-center rounded-md border border-border hover:bg-background disabled:opacity-40"><Minus className="h-4 w-4" /></button>
            <label className="min-w-0 text-sm font-medium">Zoom
              <input aria-label="Zoom do enquadramento" type="range" min="1" max="4" step="0.05" value={zoom} onChange={event => changeZoom(Number(event.target.value))} disabled={!bitmap || busy} className="mt-2 block min-h-6 w-full accent-primary" />
            </label>
            <button type="button" onClick={() => changeZoom(zoom + 0.1)} disabled={!bitmap || zoom >= 4 || busy} aria-label="Aumentar zoom" className="grid h-11 w-11 place-items-center rounded-md border border-border hover:bg-background disabled:opacity-40"><Plus className="h-4 w-4" /></button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-secondary">
            <span>Use o dedo no celular ou o mouse no computador para posicionar.</span>
            <button type="button" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }} disabled={!bitmap || busy} className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 font-semibold text-primary hover:bg-background disabled:opacity-40"><RotateCcw className="h-3.5 w-3.5" />Centralizar</button>
          </div>
          {cropError && <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{cropError}</p>}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-border bg-surface px-3 py-3 sm:flex-row sm:justify-end sm:px-6">
          <button type="button" onClick={onCancel} disabled={busy} className="min-h-11 rounded-md border border-border px-5 py-2 text-sm font-semibold hover:bg-background disabled:opacity-50">Cancelar</button>
          <button type="button" onClick={() => void confirmCrop()} disabled={!bitmap || loadError || busy} className="min-h-11 rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-wait disabled:opacity-60">{busy ? 'Enviando capa…' : 'Aplicar enquadramento'}</button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
