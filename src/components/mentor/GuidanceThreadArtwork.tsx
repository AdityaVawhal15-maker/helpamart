import { useRef, useState, type PointerEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * Original art-directed SVG editorial illustration: "The Guidance Thread".
 * Zero stock photography. Zero AI portraits. Zero generic icon-library boxes.
 * Depicts a single continuous path transforming from tangled uncertainty into
 * conversation, structured knowledge, time, and clear forward direction.
 */
export function GuidanceThreadArtwork() {
  const reduceMotion = useReducedMotion()
  const containerRef = useRef<HTMLDivElement>(null)
  const [shift, setShift] = useState({ x: 0, y: 0 })

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (reduceMotion) return
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setShift({ x: nx * 7, y: ny * 6 })
  }

  function handlePointerLeave() {
    setShift({ x: 0, y: 0 })
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full select-none"
      aria-label="Illustration showing a tangled question straightening through conversation, an open notebook, and a simple schedule into a clear upward path"
      role="img"
    >
      <svg
        viewBox="0 0 640 480"
        className="w-full h-auto block overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="hc-thread-grad" x1="36" y1="320" x2="594" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6C7681" stopOpacity="0.82" />
            <stop offset="30%" stopColor="#176B67" />
            <stop offset="68%" stopColor="#123D3B" />
            <stop offset="100%" stopColor="#123D3B" />
          </linearGradient>
          <linearGradient id="hc-thread-shadow" x1="36" y1="340" x2="594" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FBEADC" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#E5F3EF" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#E7F0FA" stopOpacity="0.85" />
          </linearGradient>
          <filter id="hc-soft-grain" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="2" stitchTiles="stitch" result="noise" />
            <feColorMatrix type="saturate" values="0" in="noise" result="gray" />
            <feComponentTransfer in="gray" result="soft">
              <feFuncA type="linear" slope="0.032" />
            </feComponentTransfer>
          </filter>
          <filter id="hc-card-shadow" x="-15%" y="-15%" width="130%" height="135%">
            <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#161B22" floodOpacity="0.065" />
          </filter>
        </defs>

        {/* Subtle organic editorial backdrops — no hard rectangle box */}
        <g
          style={{
            transform: reduceMotion ? undefined : `translate(${shift.x * -0.45}px, ${shift.y * -0.45}px)`,
            transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <ellipse cx="145" cy="316" rx="108" ry="86" fill="#FBEADC" fillOpacity="0.62" />
          <ellipse cx="332" cy="244" rx="132" ry="96" fill="#E5F3EF" fillOpacity="0.72" />
          <ellipse cx="508" cy="146" rx="96" ry="84" fill="#E7F0FA" fillOpacity="0.7" />
          <rect x="0" y="0" width="640" height="480" filter="url(#hc-soft-grain)" opacity="0.6" pointerEvents="none" />
        </g>

        {/* Faint ruled editorial contour lines */}
        <path
          d="M28 386 Q 190 368, 340 310 T 612 198"
          stroke="#E5E7E8"
          strokeWidth="1"
          strokeDasharray="4 6"
          opacity="0.9"
        />

        {/* Soft ribbon halo following the guidance thread */}
        <motion.path
          d="M42 326 C 72 322, 74 268, 108 268 C 142 268, 138 358, 104 352 C 74 346, 98 296, 162 294 C 214 292, 224 238, 286 238 C 344 238, 366 254, 412 206 C 458 158, 514 142, 578 88"
          stroke="url(#hc-thread-shadow)"
          strokeWidth="18"
          strokeLinecap="round"
          initial={reduceMotion ? false : { pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 0.9 }}
          transition={{ duration: 1.35, ease: EASE }}
        />

        {/* PRIMARY CONTINUOUS GUIDANCE THREAD: tangled -> calm -> upward direction */}
        <motion.path
          d="M42 326 C 72 322, 74 268, 108 268 C 142 268, 138 358, 104 352 C 74 346, 98 296, 162 294 C 214 292, 224 238, 286 238 C 344 238, 366 254, 412 206 C 458 158, 514 142, 578 88"
          stroke="url(#hc-thread-grad)"
          strokeWidth="2.8"
          strokeLinecap="round"
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.25, ease: EASE }}
        />

        {/* Upward Direction Arrowhead at end of thread */}
        <motion.path
          d="M558 84 L580 86 L575 108"
          stroke="#123D3B"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reduceMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.38, delay: 1.12, ease: EASE }}
        />

        {/* Warm accent beacon at destination */}
        <motion.circle
          cx="584"
          cy="82"
          r="5.5"
          fill="#D1F58A"
          stroke="#123D3B"
          strokeWidth="1.8"
          initial={reduceMotion ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.32, delay: 1.26, ease: EASE }}
        />

        {/* ── Moment 1: The Question (left tangled origin) ── */}
        <motion.g
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.22, ease: EASE }}
          style={{
            transform: reduceMotion ? undefined : `translate(${shift.x * 0.55}px, ${shift.y * 0.55}px)`,
            transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <circle cx="110" cy="212" r="24" fill="#FFFFFF" stroke="#E5E7E8" strokeWidth="1.2" filter="url(#hc-card-shadow)" />
          <text
            x="110"
            y="221"
            textAnchor="middle"
            fontFamily="Instrument Serif, Georgia, serif"
            fontStyle="italic"
            fontSize="28"
            fill="#123D3B"
          >
            ?
          </text>
          {/* Delicate handwritten annotation */}
          <path d="M114 242 C 115 250, 114 256, 112 262" stroke="#8F4230" strokeWidth="1.3" strokeDasharray="2.5 3" strokeLinecap="round" opacity="0.65" />
          <text
            x="56"
            y="404"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="11.5"
            fontWeight="500"
            letterSpacing="0.02em"
            fill="#59636E"
          >
            Where do I start?
          </text>
          <path d="M56 411 Q 102 414, 150 409" stroke="#8F4230" strokeWidth="1.2" strokeLinecap="round" opacity="0.45" />
        </motion.g>

        {/* ── Moment 2: The Conversation (overlapping tactile speech arcs) ── */}
        <motion.g
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.52, delay: 0.45, ease: EASE }}
          style={{
            transform: reduceMotion ? undefined : `translate(${shift.x * 0.75}px, ${shift.y * 0.75}px)`,
            transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Learner bubble */}
          <g filter="url(#hc-card-shadow)">
            <rect x="172" y="146" width="114" height="58" rx="18" fill="#FFFFFF" stroke="#E5E7E8" strokeWidth="1.2" />
            <path d="M192 204 L184 216 L206 204 Z" fill="#FFFFFF" />
            <line x1="190" y1="168" x2="254" y2="168" stroke="#D5DBE0" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="190" y1="181" x2="238" y2="181" stroke="#E5E7E8" strokeWidth="2.4" strokeLinecap="round" />
          </g>

          {/* Mentor response bubble */}
          <g filter="url(#hc-card-shadow)">
            <rect x="234" y="192" width="128" height="62" rx="18" fill="#123D3B" />
            <path d="M336 254 L344 266 L320 254 Z" fill="#123D3B" />
            <line x1="254" y1="215" x2="338" y2="215" stroke="#E5F3EF" strokeWidth="2.4" strokeLinecap="round" opacity="0.92" />
            <line x1="254" y1="229" x2="314" y2="229" stroke="#D1F58A" strokeWidth="2.4" strokeLinecap="round" opacity="0.95" />
          </g>
        </motion.g>

        {/* ── Moment 3: Open Notebook (your hard-won experience) ── */}
        <motion.g
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.56, delay: 0.68, ease: EASE }}
          style={{
            transform: reduceMotion ? undefined : `translate(${shift.x * 0.9}px, ${shift.y * 0.9}px)`,
            transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <g transform="translate(274 294) rotate(-2.5)" filter="url(#hc-card-shadow)">
            {/* Cover */}
            <rect x="0" y="0" width="152" height="106" rx="12" fill="#FFFFFF" stroke="#E5E7E8" strokeWidth="1.3" />
            {/* Spine crease */}
            <line x1="76" y1="6" x2="76" y2="100" stroke="#E5E7E8" strokeWidth="1.3" />
            {/* Bookmark ribbon */}
            <path d="M112 0 L124 0 L124 28 L118 22 L112 28 Z" fill="#D1F58A" stroke="#123D3B" strokeWidth="0.9" />
            {/* Left page notes */}
            <line x1="16" y1="24" x2="58" y2="24" stroke="#123D3B" strokeWidth="2.1" strokeLinecap="round" opacity="0.8" />
            <line x1="16" y1="38" x2="62" y2="38" stroke="#CBD2D7" strokeWidth="2" strokeLinecap="round" />
            <line x1="16" y1="50" x2="52" y2="50" stroke="#CBD2D7" strokeWidth="2" strokeLinecap="round" />
            <line x1="16" y1="62" x2="60" y2="62" stroke="#CBD2D7" strokeWidth="2" strokeLinecap="round" />
            <circle cx="20" cy="80" r="3" fill="#176B67" />
            <line x1="29" y1="80" x2="56" y2="80" stroke="#176B67" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            {/* Right page clarity diagram */}
            <path d="M90 76 L106 60 L120 66 L136 44" stroke="#123D3B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="136" cy="44" r="3.2" fill="#8F4230" />
            <line x1="90" y1="86" x2="136" y2="86" stroke="#E5E7E8" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </motion.g>

        {/* ── Moment 4: Compact Illustrative Calendar Card ── */}
        <motion.g
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.54, delay: 0.86, ease: EASE }}
          style={{
            transform: reduceMotion ? undefined : `translate(${shift.x * 1.05}px, ${shift.y * 1.05}px)`,
            transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <g transform="translate(422 140) rotate(2)" filter="url(#hc-card-shadow)">
            <rect x="0" y="0" width="128" height="114" rx="14" fill="#FFFFFF" stroke="#E5E7E8" strokeWidth="1.3" />
            {/* Top header bar */}
            <rect x="0" y="0" width="128" height="28" rx="14" fill="#F7F6F2" />
            <rect x="0" y="16" width="128" height="12" fill="#F7F6F2" />
            <line x1="0" y1="28" x2="128" y2="28" stroke="#E5E7E8" strokeWidth="1" />
            <text x="14" y="18" fontFamily="Manrope, system-ui, sans-serif" fontSize="9.5" fontWeight="700" fill="#161B22" letterSpacing="0.06em">
              THIS WEEK
            </text>
            {/* Slots grid */}
            <rect x="12" y="40" width="32" height="18" rx="5" fill="#F7F6F2" />
            <rect x="48" y="40" width="32" height="18" rx="5" fill="#E5F3EF" stroke="#176B67" strokeWidth="1" />
            <rect x="84" y="40" width="32" height="18" rx="5" fill="#F7F6F2" />

            <rect x="12" y="64" width="32" height="18" rx="5" fill="#FBEADC" stroke="#8F4230" strokeWidth="0.9" strokeOpacity="0.45" />
            <rect x="48" y="64" width="32" height="18" rx="5" fill="#F7F6F2" />
            <rect x="84" y="64" width="32" height="18" rx="5" fill="#123D3B" />
            <path d="M95 73 L99 77 L106 69" stroke="#D1F58A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

            <line x1="14" y1="98" x2="72" y2="98" stroke="#CBD2D7" strokeWidth="2" strokeLinecap="round" />
            <circle cx="110" cy="98" r="3.5" fill="#D1F58A" stroke="#123D3B" strokeWidth="1" />
          </g>
        </motion.g>

        {/* Quiet destination caption */}
        <motion.g
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 1.15, ease: EASE }}
        >
          <text
            x="530"
            y="60"
            textAnchor="end"
            fontFamily="Instrument Serif, Georgia, serif"
            fontStyle="italic"
            fontSize="20"
            fill="#123D3B"
          >
            clearer direction
          </text>
        </motion.g>

        {/* Restrained focal nodes sitting directly on the guidance path */}
        <motion.circle
          cx="162"
          cy="294"
          r="4"
          fill="#FFFFFF"
          stroke="#176B67"
          strokeWidth="2.2"
          initial={reduceMotion ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.28, delay: 0.55, ease: EASE }}
        />
        <motion.circle
          cx="412"
          cy="206"
          r="4"
          fill="#FFFFFF"
          stroke="#123D3B"
          strokeWidth="2.2"
          initial={reduceMotion ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.28, delay: 0.92, ease: EASE }}
        />
      </svg>
    </div>
  )
}
