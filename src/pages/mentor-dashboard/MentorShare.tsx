import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, ExternalLink, QrCode, Share2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import { generateQrMatrix } from '@/lib/qrMatrix'
import { formatInr } from '@/lib/revenue'
import { useToast } from '@/components/ui/Toast'

export default function MentorShare() {
  const { mentor } = useAuth()
  const { toast } = useToast()
  const cardCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const [copied, setCopied] = useState(false)
  const [cardFormat, setCardFormat] = useState<'square' | 'landscape'>('square')

  const isApproved = mentor?.status === 'published' && mentor?.verificationState === 'approved'
  const profileUrl = mentor?.slug ? `https://helpamart.com/mentor/${mentor.slug}` : 'https://helpamart.com/find-mentor'

  const qrMatrix = useMemo(() => generateQrMatrix(profileUrl), [profileUrl])

  useEffect(() => {
    const canvas = cardCanvasRef.current
    if (!canvas) return
    const width = cardFormat === 'square' ? 1080 : 1200
    const height = cardFormat === 'square' ? 1080 : 630
    canvas.width = width
    canvas.height = height

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Editorial warm porcelain background
    ctx.fillStyle = '#FAF8F5'
    ctx.fillRect(0, 0, width, height)

    // Subtle sapphire studio frame
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = '#DCE1EC'
    ctx.lineWidth = 4
    const pad = 56
    ctx.fillRect(pad, pad, width - pad * 2, height - pad * 2)
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2)

    // Top bar pill
    ctx.fillStyle = '#E0F4EC'
    ctx.fillRect(pad + 56, pad + 56, 330, 48)
    ctx.fillStyle = '#126B65'
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif'
    ctx.fillText(isApproved ? 'VERIFIED ON HELPAMART' : 'HELPAMART MENTOR DRAFT', pad + 78, pad + 88)

    // Mentor identity
    ctx.fillStyle = '#151A24'
    ctx.font = `bold ${cardFormat === 'square' ? 58 : 48}px Georgia, serif`
    ctx.fillText((mentor?.name || 'Helpamart Mentor').slice(0, 26), pad + 56, pad + 185)

    ctx.fillStyle = '#4F596B'
    ctx.font = '500 30px system-ui, -apple-system, sans-serif'
    ctx.fillText((mentor?.role || '1:1 Guidance & Career Mentorship').slice(0, 44), pad + 56, pad + 240)

    const minPrice = mentor?.services?.[0]?.priceCents ? formatInr(mentor.services[0].priceCents) : '₹299'
    const firstSvcTitle = mentor?.services?.[0]?.title || '1:1 Guidance Session'
    ctx.fillStyle = '#172B4D'
    ctx.font = '600 28px system-ui, -apple-system, sans-serif'
    ctx.fillText(`${firstSvcTitle.slice(0, 32)} · Starting ${minPrice}`, pad + 56, height - pad - 150)

    ctx.fillStyle = '#5C6678'
    ctx.font = '500 22px system-ui, -apple-system, sans-serif'
    ctx.fillText(profileUrl.replace('https://', ''), pad + 56, height - pad - 92)

    // Draw scannable QR block at bottom-right
    const qrSize = cardFormat === 'square' ? 240 : 196
    const cell = Math.floor(qrSize / qrMatrix.length)
    const boxSize = cell * qrMatrix.length
    const qx = width - pad - 56 - boxSize
    const qy = height - pad - 56 - boxSize

    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(qx - 14, qy - 14, boxSize + 28, boxSize + 28)
    ctx.fillStyle = '#151A24'
    qrMatrix.forEach((row, r) => {
      row.forEach((dark, c) => {
        if (dark) ctx.fillRect(qx + c * cell, qy + r * cell, cell, cell)
      })
    })
  }, [cardFormat, isApproved, mentor, profileUrl, qrMatrix])

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(profileUrl)
      setCopied(true)
      toast('Profile link copied.', 'success')
      setTimeout(() => setCopied(false), 2000)
    } catch { /* ignore */ }
  }

  function downloadShareCard() {
    const canvas = cardCanvasRef.current
    if (!canvas) return
    const url = canvas.toDataURL('image/png')
    const a = document.createElement('a')
    a.href = url
    a.download = `helpamart-${mentor?.slug || 'mentor'}-${cardFormat}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
    toast('High-resolution share card downloaded.', 'success')
  }

  const shareText = encodeURIComponent(
    `Book a 1:1 mentoring conversation with me on Helpamart: ${profileUrl}`,
  )

  return (
    <MentorStudioLayout
      title="Share & Grow"
      subtitle="Distribute your mentor link with a scannable QR code and print/social-ready share cards."
    >
      <div className="space-y-6">
        {!isApproved && (
          <div className="rounded-xl border border-[#F3D19E] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
            <strong>Heads up:</strong> Public visitor access goes live only after your mentor application is approved. Share assets below are ready to test now.
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          {/* Left: Link Copy + Native QR SVG + Social Launchers */}
          <div className="space-y-5">
            <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#151A24]">Your Helpamart Page Link</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  readOnly
                  value={profileUrl}
                  aria-label="Your Helpamart profile URL"
                  className="min-h-11 flex-1 rounded-xl border border-[#CBD3E1] bg-[#FAFBFD] px-3.5 text-xs font-medium text-[#151A24]"
                />
                <button
                  type="button"
                  onClick={copyUrl}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#172B4D] px-4 text-xs font-semibold text-white"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(profileUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#CBD3E1] px-4 text-xs font-semibold text-[#172B4D] hover:border-[#172B4D]"
                >
                  <Share2 className="h-3.5 w-3.5" /> Share on LinkedIn
                </a>
                <a
                  href={`https://wa.me/?text=${shareText}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#CBD3E1] px-4 text-xs font-semibold text-[#126B65] hover:border-[#126B65]"
                >
                  WhatsApp
                </a>
                {isApproved && mentor?.slug && (
                  <a
                    href={profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#E0F4EC] px-4 text-xs font-semibold text-[#126B65]"
                  >
                    Open page <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </section>

            {/* Vector QR Block */}
            <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 flex flex-wrap items-center gap-5">
              <div className="rounded-2xl border border-[#E2E6EF] bg-white p-3">
                <svg
                  width={136}
                  height={136}
                  viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                  role="img"
                  aria-label="QR code pointing to mentor profile"
                >
                  <rect width={qrMatrix.length} height={qrMatrix.length} fill="#FFFFFF" />
                  {qrMatrix.map((row, r) =>
                    row.map((dark, c) =>
                      dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#151A24" /> : null,
                    ),
                  )}
                </svg>
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#126B65]">
                  <QrCode className="h-4 w-4" /> Instant Scan QR Code
                </div>
                <p className="text-xs leading-relaxed text-[#5C6678]">
                  Add this scannable QR to workshop slides, resumes, or student event handouts. Points straight to your booking page.
                </p>
              </div>
            </section>
          </div>

          {/* Right: Downloadable Share Card Preview */}
          <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#151A24]">Downloadable Share Graphic</h2>
              <div className="flex gap-1.5">
                {(['square', 'landscape'] as const).map(fmt => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setCardFormat(fmt)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      cardFormat === fmt ? 'bg-[#172B4D] text-white' : 'border border-[#CBD3E1]'
                    }`}
                  >
                    {fmt === 'square' ? '1080×1080 Square' : '1200×630 LinkedIn'}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#DCE1EC] bg-[#FAF8F5]">
              <canvas ref={cardCanvasRef} className="w-full h-auto block" />
            </div>

            <button
              type="button"
              onClick={downloadShareCard}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#172B4D] text-xs font-semibold text-white hover:bg-[#1E3A68]"
            >
              <Download className="h-4 w-4" />
              Download PNG Share Card
            </button>
          </section>
        </div>
      </div>
    </MentorStudioLayout>
  )
}
