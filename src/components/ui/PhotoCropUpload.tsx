import { useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, X, CheckCircle2, ZoomIn, ZoomOut } from 'lucide-react'
import Cropper from 'react-easy-crop'
import type { Area, Point } from 'react-easy-crop'
import { uploadProfilePhoto } from '@/lib/supabase'
import { useToast } from './Toast'
import 'react-easy-crop/react-easy-crop.css'

interface PhotoCropUploadProps {
  currentPhotoUrl: string | null
  photoInitials: string
  onPhotoUploadSuccess: (photoUrl: string) => void
  uploading?: boolean
  disabled?: boolean
  allowLocalPreviewFallback?: boolean
}

async function getCroppedImg(imageSrc: string, croppedAreaPixels: Area): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.src = imageSrc
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const size = Math.min(croppedAreaPixels.width, croppedAreaPixels.height)
      canvas.width = size
      canvas.height = size

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Could not get canvas context'))
        return
      }

      ctx.drawImage(
        img,
        croppedAreaPixels.x,
        croppedAreaPixels.y,
        size,
        size,
        0,
        0,
        size,
        size,
      )

      canvas.toBlob(
        blob => {
          if (blob) resolve(blob)
          else reject(new Error('Could not create image blob'))
        },
        'image/jpeg',
        0.92,
      )
    }
    img.onerror = () => reject(new Error('Could not load image'))
  })
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not convert image'))
    reader.readAsDataURL(blob)
  })
}

export function PhotoCropUpload({
  currentPhotoUrl,
  photoInitials,
  onPhotoUploadSuccess,
  uploading = false,
  disabled = false,
  allowLocalPreviewFallback = false,
}: PhotoCropUploadProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement>(null)
  const { toast } = useToast()

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [showCropModal, setShowCropModal] = useState(false)
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast('Please select a JPG, PNG, or WebP image.', 'error')
      return
    }

    if (file.size > 4 * 1024 * 1024) {
      toast('Image must be less than 4MB.', 'error')
      return
    }

    setSelectedFile(file)
    const reader = new FileReader()
    reader.onload = ev => {
      setPreviewUrl(ev.target?.result as string)
      setShowCropModal(true)
      setCrop({ x: 0, y: 0 })
      setZoom(1)
      setCroppedAreaPixels(null)
    }
    reader.readAsDataURL(file)
  }

  const handleCropComplete = useCallback(
    (_croppedArea: Area, areaPixels: Area) => {
      setCroppedAreaPixels(areaPixels)

      if (previewCanvasRef.current && previewUrl) {
        getCroppedImg(previewUrl, areaPixels)
          .then(blob => {
            const canvas = previewCanvasRef.current
            if (!canvas) return
            const url = URL.createObjectURL(blob)
            const img = new Image()
            img.src = url
            img.onload = () => {
              const ctx = canvas.getContext('2d')
              if (ctx) {
                canvas.width = img.width
                canvas.height = img.height
                ctx.drawImage(img, 0, 0)
              }
              URL.revokeObjectURL(url)
            }
          })
          .catch(() => {})
      }
    },
    [previewUrl],
  )

  const handleCropConfirm = async () => {
    if (!selectedFile || !previewUrl || !croppedAreaPixels) return

    setIsProcessing(true)
    try {
      const blob = await getCroppedImg(previewUrl, croppedAreaPixels)
      const croppedFile = new File([blob], selectedFile.name, { type: 'image/jpeg' })
      const userId = localStorage.getItem('supabase-auth-user-id') || 'anon'

      let photoUrl: string
      try {
        photoUrl = await uploadProfilePhoto(croppedFile, userId)
      } catch (uploadErr) {
        if (allowLocalPreviewFallback) {
          photoUrl = await blobToDataUrl(blob)
        } else {
          throw uploadErr
        }
      }

      onPhotoUploadSuccess(photoUrl)
      setShowCropModal(false)
      setSelectedFile(null)
      setPreviewUrl(null)
      setCrop({ x: 0, y: 0 })
      setZoom(1)
      setCroppedAreaPixels(null)
      toast('Profile photo updated!', 'success')
    } catch (error) {
      console.error('[PhotoCropUpload] crop/upload error:', error)
      toast((error as Error).message || 'Could not update photo.', 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleCancel = () => {
    setShowCropModal(false)
    setSelectedFile(null)
    setPreviewUrl(null)
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedAreaPixels(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <>
      <div className="flex items-center gap-4">
        <div className="w-20 h-20 rounded-2xl bg-ink text-white overflow-hidden shrink-0 border border-warm-grey flex items-center justify-center font-display text-2xl font-bold">
          {currentPhotoUrl ? (
            <img src={currentPhotoUrl} className="w-full h-full object-cover" alt="Profile portrait" />
          ) : (
            <span>{photoInitials || '?'}</span>
          )}
        </div>

        <div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={disabled || uploading || isProcessing}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-ink/15 rounded-full text-sm text-ink font-semibold bg-white hover:border-ink hover:bg-ivory transition-colors disabled:opacity-50 cursor-pointer"
          >
            {uploading || isProcessing ? (
              <>
                <div className="h-4 w-4 rounded-full border-2 border-ink border-t-transparent animate-spin" />
                Processing…
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" aria-hidden="true" />
                {currentPhotoUrl ? 'Change Photo' : 'Upload Photo'}
              </>
            )}
          </button>
          <p className="text-xs text-secondary mt-1.5">JPG, PNG or WebP · Max 4MB</p>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="visually-hidden"
          onChange={handleFileSelect}
          disabled={disabled || uploading || isProcessing}
        />
      </div>

      <AnimatePresence>
        {showCropModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-ink/55 backdrop-blur-xs flex items-center justify-center z-50 p-4"
            onClick={handleCancel}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl border border-warm-grey w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6 border-b border-warm-grey flex items-center justify-between">
                <h2 className="text-lg font-display font-bold text-ink">Crop Profile Photograph</h2>
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={isProcessing}
                  aria-label="Close crop dialog"
                  className="text-secondary hover:text-ink transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto flex flex-col p-6">
                <div className="flex-1 flex flex-col gap-6">
                  {previewUrl && (
                    <div className="flex flex-col gap-3">
                      <p className="text-sm font-medium text-ink">Position your portrait</p>
                      <div
                        className="relative w-full mx-auto bg-ivory rounded-2xl overflow-hidden"
                        style={{ aspectRatio: '1', maxWidth: '400px' }}
                      >
                        <Cropper
                          image={previewUrl}
                          crop={crop}
                          zoom={zoom}
                          aspect={1}
                          cropShape="rect"
                          showGrid={false}
                          onCropChange={setCrop}
                          onCropComplete={handleCropComplete}
                          onZoomChange={setZoom}
                          classes={{
                            containerClassName: 'absolute inset-0',
                            mediaClassName: 'w-full h-full',
                            cropAreaClassName: 'border-2 border-lime shadow-lg',
                          }}
                          restrictPosition={false}
                        />
                      </div>

                      <div className="flex items-center gap-3 px-2 justify-center">
                        <button
                          type="button"
                          onClick={() => setZoom(Math.max(1, zoom - 0.2))}
                          disabled={zoom <= 1}
                          className="p-2 text-secondary hover:text-ink hover:bg-ivory rounded-full transition-colors disabled:opacity-40 cursor-pointer"
                          aria-label="Zoom out"
                        >
                          <ZoomOut className="h-4 w-4" aria-hidden="true" />
                        </button>

                        <div className="flex-1 flex items-center gap-2 max-w-xs">
                          <input
                            type="range"
                            min="1"
                            max="3"
                            step="0.1"
                            value={zoom}
                            onChange={e => setZoom(Number(e.target.value))}
                            aria-label="Photo zoom"
                            className="flex-1 h-1.5 bg-warm-grey rounded-lg appearance-none cursor-pointer accent-ink"
                          />
                          <span className="text-xs text-secondary w-9 text-right">
                            {zoom.toFixed(1)}x
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setZoom(Math.min(3, zoom + 0.2))}
                          disabled={zoom >= 3}
                          className="p-2 text-secondary hover:text-ink hover:bg-ivory rounded-full transition-colors disabled:opacity-40 cursor-pointer"
                          aria-label="Zoom in"
                        >
                          <ZoomIn className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}

                  {previewUrl && (
                    <div className="flex flex-col gap-2 items-center">
                      <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
                        Preview
                      </p>
                      <div className="w-32 h-32 rounded-2xl bg-ivory border border-warm-grey overflow-hidden flex items-center justify-center">
                        <canvas ref={previewCanvasRef} className="w-full h-full" />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 pt-6 mt-auto border-t border-warm-grey">
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={isProcessing}
                    className="btn-outline flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCropConfirm}
                    disabled={isProcessing}
                    className="btn-ink flex-1"
                  >
                    {isProcessing ? 'Processing…' : (
                      <>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Confirm &amp; Use Photo
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
