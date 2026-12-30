import { useEffect, useRef, useState } from 'react'
import { RotateCcw, Upload, ZoomIn } from 'lucide-react'
import type { ConciergePortraitCrop } from '@/lib/conciergeApi'

export const CONCIERGE_BACKDROPS = [
  { id: 'apricot', label: 'Soft Apricot', hex: '#F1D1BB' },
  { id: 'warm-sand', label: 'Warm Sand', hex: '#EADCC8' },
  { id: 'blush', label: 'Blush Clay', hex: '#EAD8DC' },
  { id: 'powder', label: 'Powder Blue', hex: '#CEDCEA' },
  { id: 'lavender', label: 'Muted Lavender', hex: '#DED8EB' },
  { id: 'sage', label: 'Soft Sage', hex: '#DCE3D8' },
  { id: 'porcelain', label: 'Porcelain Ivory', hex: '#F5EFE7' },
] as const

export interface PortraitCropStudioProps {
  mentorName: string
  currentPhotoUrl: string | null
  value: ConciergePortraitCrop
  onChange: (crop: ConciergePortraitCrop) => void
  onProcessedChange: (payload: {
    croppedDataUrl: string | null
    originalDataUrl: string | null
    previewUrl: string | null
  }) => void
}

const DEFAULT_CROP: ConciergePortraitCrop = {
  zoom: 1.05,
  offsetX: 0,
  offsetY: 0,
  backdrop: '#F1D1BB',
  shape: 'circle',
}

/**
 * Interactive Circular Portrait Cropper & Edge Fringe Cleaner.
 * Accepts uploaded JPEG/PNG/WebP images, lets the admin zoom/pan/trim dark outer corners
 * into clean alpha transparency without altering the person's face, and exports a crisp 768x768 PNG.
 */
export function PortraitCropStudio({
  mentorName,
  currentPhotoUrl,
  value,
  onChange,
  onProcessedChange,
}: PortraitCropStudioProps) {
  const crop = value?.shape ? value : DEFAULT_CROP
  const [sourceDataUrl, setSourceDataUrl] = useState<string | null>(null)
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null)
  const [edgeTrimPx, setEdgeTrimPx] = useState<number>(4)
  const [fileError, setFileError] = useState('')
  const previewCanvasRef = useRef<HTMLCanvasElement>(null)
  const draggingRef = useRef<{ x: number; y: number; startOx: number; startOy: number } | null>(null)

  useEffect(() => {
    const src = sourceDataUrl || currentPhotoUrl
    if (!src) {
      setLoadedImg(null)
      return
    }
    let alive = true
    const img = new Image()
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => {
      if (alive) setLoadedImg(img)
    }
    img.onerror = () => {
      if (alive) setLoadedImg(null)
    }
    img.src = src
    return () => {
      alive = false
    }
  }, [sourceDataUrl, currentPhotoUrl])

  useEffect(() => {
    const canvas = previewCanvasRef.current
    if (!canvas || !loadedImg) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const size = 256
    canvas.width = size
    canvas.height = size
    ctx.clearRect(0, 0, size, size)

    const radius = Math.max(40, size / 2 - edgeTrimPx)
    ctx.save()
    ctx.beginPath()
    ctx.arc(size / 2, size / 2, radius, 0, Math.PI * 2)
    ctx.closePath()
    ctx.clip()

    const iw = loadedImg.naturalWidth || 1
    const ih = loadedImg.naturalHeight || 1
    const baseScale = Math.max(size / iw, size / ih)
    const finalScale = baseScale * crop.zoom
    const drawW = iw * finalScale
    const drawH = ih * finalScale
    const dx = (size - drawW) / 2 + (crop.offsetX * size) / 256
    const dy = (size - drawH) / 2 + (crop.offsetY * size) / 256

    ctx.drawImage(loadedImg, dx, dy, drawW, drawH)
    ctx.restore()

    // Export high-resolution transparent circular cutout PNG only when source image was locally uploaded or CORS-safe
    try {
      const exportSize = 768
      const out = document.createElement('canvas')
      out.width = exportSize
      out.height = exportSize
      const octx = out.getContext('2d')
      if (octx) {
        const er = Math.max(120, exportSize / 2 - edgeTrimPx * 3)
        octx.beginPath()
        octx.arc(exportSize / 2, exportSize / 2, er, 0, Math.PI * 2)
        octx.closePath()
        octx.clip()
        const bScale = Math.max(exportSize / iw, exportSize / ih) * crop.zoom
        const dw = iw * bScale
        const dh = ih * bScale
        const ex = (exportSize - dw) / 2 + (crop.offsetX * exportSize) / 256
        const ey = (exportSize - dh) / 2 + (crop.offsetY * exportSize) / 256
        octx.drawImage(loadedImg, ex, ey, dw, dh)
        const pngData = out.toDataURL('image/png')
        onProcessedChange({
          croppedDataUrl: sourceDataUrl ? pngData : null,
          originalDataUrl: sourceDataUrl,
          previewUrl: pngData,
        })
      }
    } catch {
      // External cross-origin image cannot be read back via toDataURL; preview CSS still updates cleanly
      onProcessedChange({
        croppedDataUrl: null,
        originalDataUrl: null,
        previewUrl: null,
      })
    }
  }, [loadedImg, crop.zoom, crop.offsetX, crop.offsetY, crop.backdrop, edgeTrimPx, sourceDataUrl])

  function handleFile(file: File | undefined) {
    setFileError('')
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFileError('Please choose a PNG, JPEG, or WebP portrait photograph.')
      return
    }
    if (file.size > 4_000_000) {
      setFileError('Portrait file must be under 4 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceDataUrl(reader.result)
        onChange({ ...crop, zoom: 1.05, offsetX: 0, offsetY: 0 })
      }
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-4 rounded-2xl border border-[#E5DDD5] bg-[#FAF7F2] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#501C2B]">
            Portrait Framing &amp; Circular Cutout
          </p>
          <p className="text-[12.5px] text-[#615D60] mt-0.5">
            Clean circular crop with transparent corners — zero harsh dark borders across Helpamart cards.
          </p>
        </div>
        <label className="hmc-btn-soft cursor-pointer !min-h-[38px] !text-xs">
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          Upload Photo
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={e => handleFile(e.target.files?.[0])}
          />
        </label>
      </div>

      {fileError && (
        <p className="text-xs font-semibold text-[#A33820]" role="alert">
          {fileError}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        {/* Interactive Drag Stage */}
        <div className="sm:col-span-5 flex flex-col items-center gap-2.5">
          <div
            className="relative w-44 h-44 rounded-3xl border border-[#E5DDD5] flex items-center justify-center overflow-hidden shadow-xs select-none cursor-grab active:cursor-grabbing"
            style={{ backgroundColor: crop.backdrop }}
            onPointerDown={e => {
              draggingRef.current = {
                x: e.clientX,
                y: e.clientY,
                startOx: crop.offsetX,
                startOy: crop.offsetY,
              }
            }}
            onPointerMove={e => {
              if (!draggingRef.current) return
              const dx = e.clientX - draggingRef.current.x
              const dy = e.clientY - draggingRef.current.y
              onChange({
                ...crop,
                offsetX: Math.max(-160, Math.min(160, Math.round(draggingRef.current.startOx + dx))),
                offsetY: Math.max(-160, Math.min(160, Math.round(draggingRef.current.startOy + dy))),
              })
            }}
            onPointerUp={() => {
              draggingRef.current = null
            }}
            onPointerLeave={() => {
              draggingRef.current = null
            }}
          >
            {loadedImg ? (
              <canvas
                ref={previewCanvasRef}
                aria-label={`${mentorName || 'Mentor'} circular portrait crop preview`}
                className="w-36 h-36 rounded-full drop-shadow-sm"
              />
            ) : (
              <div className="w-32 h-32 rounded-full bg-white/70 border border-[#501C2B]/15 flex items-center justify-center font-display font-bold text-2xl text-[#501C2B]">
                {(mentorName || 'M').slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          <span className="text-[11px] text-[#615D60]">Drag inside frame to reposition</span>
        </div>

        {/* Fine Sliders & Warm Surface Swatches */}
        <div className="sm:col-span-7 space-y-3.5">
          <div>
            <div className="flex justify-between text-xs font-semibold text-[#201E20] mb-1">
              <span className="inline-flex items-center gap-1">
                <ZoomIn className="w-3.5 h-3.5 text-[#501C2B]" aria-hidden="true" /> Zoom
              </span>
              <span className="tabular-nums text-[#615D60]">{crop.zoom.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min="1"
              max="2.2"
              step="0.02"
              value={crop.zoom}
              onChange={e => onChange({ ...crop, zoom: Number(e.target.value) })}
              className="w-full accent-[#501C2B]"
              aria-label="Portrait zoom"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-[11px] font-semibold text-[#615D60] mb-1">
                <span>Horizontal</span>
                <span className="tabular-nums">{crop.offsetX}px</span>
              </div>
              <input
                type="range"
                min="-120"
                max="120"
                step="1"
                value={crop.offsetX}
                onChange={e => onChange({ ...crop, offsetX: Number(e.target.value) })}
                className="w-full accent-[#501C2B]"
                aria-label="Horizontal offset"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-semibold text-[#615D60] mb-1">
                <span>Vertical</span>
                <span className="tabular-nums">{crop.offsetY}px</span>
              </div>
              <input
                type="range"
                min="-120"
                max="120"
                step="1"
                value={crop.offsetY}
                onChange={e => onChange({ ...crop, offsetY: Number(e.target.value) })}
                className="w-full accent-[#501C2B]"
                aria-label="Vertical offset"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-semibold text-[#615D60] mb-1">
              <span>Outer border trim (removes dark circular rings)</span>
              <span className="tabular-nums">{edgeTrimPx}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="14"
              step="1"
              value={edgeTrimPx}
              onChange={e => setEdgeTrimPx(Number(e.target.value))}
              className="w-full accent-[#501C2B]"
              aria-label="Outer border trim"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Portrait surface backdrop">
              {CONCIERGE_BACKDROPS.map(swatch => {
                const active = crop.backdrop.toLowerCase() === swatch.hex.toLowerCase()
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={swatch.label}
                    onClick={() => onChange({ ...crop, backdrop: swatch.hex })}
                    className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                      active ? 'ring-2 ring-[#501C2B] ring-offset-2 scale-110' : 'border-[#201E20]/15'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setEdgeTrimPx(4)
                onChange(DEFAULT_CROP)
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#501C2B] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset crop
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
