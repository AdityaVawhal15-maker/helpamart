import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import { STUDIO_THEMES, type StudioThemeId } from '@/data/mentorStudioPresets'
import { generateQrMatrix } from '@/lib/qrMatrix'
import { formatInr } from '@/lib/revenue'
import { useToast } from '@/components/ui/Toast'

const POSTER_TEMPLATES = [
  {
    id: 'slots',
    label: 'Weekly slots open',
    headline: 'A few 1:1 mentoring slots open this week',
    sub: 'Bring a resume question, project architecture block, or career decision.',
  },
  {
    id: 'help',
    label: 'How I can help',
    headline: 'Honest 1:1 conversations that turn uncertainty into next steps',
    sub: 'Actionable feedback with Google Meet and calendar reminders included.',
  },
  {
    id: 'milestone',
    label: 'Mentoring milestone',
    headline: 'Now mentoring students & early professionals on Helpamart',
    sub: 'Practical conversations drawn from real day-to-day work.',
  },
]

const SIZES = {
  square: { label: '1080×1080 Post', w: 1080, h: 1080 },
  portrait: { label: '1080×1350 Portrait', w: 1080, h: 1350 },
  story: { label: '1080×1920 Story', w: 1080, h: 1920 },
}

export default function MentorContentStudio() {
  const { mentor } = useAuth()
  const { toast } = useToast()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [templateId, setTemplateId] = useState('slots')
  const [sizeKey, setSizeKey] = useState<keyof typeof SIZES>('square')
  const [themeId, setThemeId] = useState<StudioThemeId>('porcelain')
  const [customHeadline, setCustomHeadline] = useState(POSTER_TEMPLATES[0].headline)
  const [customSub, setCustomSub] = useState(POSTER_TEMPLATES[0].sub)
  const [showQr, setShowQr] = useState(true)
  const [copiedCaption, setCopiedCaption] = useState(false)

  const url = mentor?.slug ? `https://helpamart.com/mentor/${mentor.slug}` : 'https://helpamart.com/find-mentor'
  const qr = useMemo(() => generateQrMatrix(url), [url])

  const captionText = useMemo(() => {
    const firstSvc = mentor?.services?.[0]?.title || '1:1 Guidance'
    const price = mentor?.services?.[0]?.priceCents ? formatInr(mentor.services[0].priceCents) : '₹299'
    return `${customHeadline}\n\n${customSub}\n\nBook "${firstSvc}" (${price}) via Helpamart:\n${url}\n\n#Mentorship #CareerGrowth #Helpamart`
  }, [customHeadline, customSub, mentor?.services, url])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { w, h } = SIZES[sizeKey]
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const th = STUDIO_THEMES[themeId] || STUDIO_THEMES.porcelain
    ctx.fillStyle = th.pageBg
    ctx.fillRect(0, 0, w, h)

    // Accent geometric band
    ctx.fillStyle = th.surfaceBg
    ctx.strokeStyle = th.border
    ctx.lineWidth = 4
    ctx.fillRect(72, 72, w - 144, h - 144)
    ctx.strokeRect(72, 72, w - 144, h - 144)

    ctx.fillStyle = th.tintBg
    ctx.fillRect(128, 128, 300, 48)
    ctx.fillStyle = th.tintText
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif'
    ctx.fillText('HELPAMART MENTOR', 152, 160)

    // Word wrap headline
    ctx.fillStyle = th.text
    ctx.font = 'bold 58px Georgia, serif'
    const words = customHeadline.split(' ')
    let line = ''
    let y = 270
    for (const word of words) {
      const test = line ? `${line} ${word}` : word
      if (ctx.measureText(test).width > w - 280) {
        ctx.fillText(line, 128, y)
        line = word
        y += 72
      } else {
        line = test
      }
    }
    if (line) ctx.fillText(line, 128, y)

    // Subtitle
    ctx.fillStyle = th.textMuted
    ctx.font = '400 32px system-ui, -apple-system, sans-serif'
    let sy = y + 72
    let sline = ''
    for (const word of customSub.split(' ')) {
      const test = sline ? `${sline} ${word}` : word
      if (ctx.measureText(test).width > w - 280) {
        ctx.fillText(sline, 128, sy)
        sline = word
        sy += 44
      } else {
        sline = test
      }
    }
    if (sline) ctx.fillText(sline, 128, sy)

    // Mentor signature footer
    ctx.fillStyle = th.text
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif'
    ctx.fillText(mentor?.name || 'Mentor Studio', 128, h - 220)
    ctx.fillStyle = th.textMuted
    ctx.font = '500 26px system-ui, -apple-system, sans-serif'
    ctx.fillText((mentor?.role || 'Practical 1:1 Guidance').slice(0, 42), 128, h - 172)
    ctx.fillStyle = th.accent
    ctx.font = '600 24px system-ui, -apple-system, sans-serif'
    ctx.fillText(url.replace('https://', ''), 128, h - 120)

    if (showQr) {
      const cell = 6
      const box = cell * qr.length
      const qx = w - 128 - box
      const qy = h - 120 - box
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(qx - 10, qy - 10, box + 20, box + 20)
      ctx.fillStyle = '#151A24'
      qr.forEach((row, r) => row.forEach((dark, c) => dark && ctx.fillRect(qx + c * cell, qy + r * cell, cell, cell)))
    }
  }, [sizeKey, themeId, customHeadline, customSub, showQr, mentor, url, qr])

  function downloadPoster() {
    const canvas = canvasRef.current
    if (!canvas) return
    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = `helpamart-poster-${sizeKey}.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
    toast('Poster PNG saved to your device.', 'success')
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(captionText)
      setCopiedCaption(true)
      toast('Social caption copied.', 'success')
      setTimeout(() => setCopiedCaption(false), 2000)
    } catch { /* ignore */ }
  }

  return (
    <MentorStudioLayout
      title="Content Studio"
      subtitle="Create crisp session posters and ready-to-edit social captions for LinkedIn or WhatsApp without external design tools."
    >
      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-5 rounded-2xl border border-[#E2E6EF] bg-white p-6">
          <div>
            <p className="text-xs font-semibold text-[#364153]">1. Choose starter message</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {POSTER_TEMPLATES.map(tpl => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setTemplateId(tpl.id)
                    setCustomHeadline(tpl.headline)
                    setCustomSub(tpl.sub)
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    templateId === tpl.id ? 'bg-[#172B4D] text-white' : 'border border-[#CBD3E1]'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-xs font-semibold text-[#364153]">
            Headline text
            <input
              type="text"
              value={customHeadline}
              onChange={e => setCustomHeadline(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm"
            />
          </label>

          <label className="block text-xs font-semibold text-[#364153]">
            Supporting note
            <textarea
              rows={2}
              value={customSub}
              onChange={e => setCustomSub(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD3E1] p-3 text-xs"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-[#364153]">Format size</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(Object.keys(SIZES) as Array<keyof typeof SIZES>).map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSizeKey(k)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      sizeKey === k ? 'bg-[#126B65] text-white' : 'border border-[#CBD3E1]'
                    }`}
                  >
                    {SIZES[k].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#364153]">Poster palette</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(['porcelain', 'ocean', 'midnight', 'terracotta'] as StudioThemeId[]).map(tid => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => setThemeId(tid)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      themeId === tid ? 'bg-[#172B4D] text-white' : 'border border-[#CBD3E1]'
                    }`}
                  >
                    {tid}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#364153]">
            <input type="checkbox" checked={showQr} onChange={e => setShowQr(e.target.checked)} className="accent-[#126B65]" />
            Include scannable QR code on poster
          </label>

          <div className="border-t border-[#EEF1F6] pt-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#151A24]">Ready-to-edit social caption</p>
              <button
                type="button"
                onClick={copyCaption}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B4D] underline"
              >
                {copiedCaption ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCaption ? 'Copied' : 'Copy caption'}
              </button>
            </div>
            <pre className="whitespace-pre-wrap rounded-xl bg-[#FAF8F5] p-3.5 text-[11px] font-sans text-[#4F596B] border border-[#E5E2DC]">
              {captionText}
            </pre>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#151A24]">Live Poster Render</h2>
            <button
              type="button"
              onClick={downloadPoster}
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white hover:bg-[#1E3A68]"
            >
              <Download className="h-4 w-4" />
              Download PNG
            </button>
          </div>
          <div className="mx-auto max-w-[440px] overflow-hidden rounded-xl border border-[#DCE1EC]">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>
        </div>
      </div>
    </MentorStudioLayout>
  )
}
