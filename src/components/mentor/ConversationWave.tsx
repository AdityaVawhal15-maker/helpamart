/**
 * "The Conversation Wave" — an original lightweight SVG representing two voices
 * meeting between a learner and a mentor. ScrollTrigger drives wave alignment,
 * luminous pulse travel, and final resolution into one clean continuous line.
 * Purely visual — zero audio, zero heavy canvas loops, static under reduced motion.
 */
export function ConversationWave({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 120"
      className={`w-full h-auto pointer-events-none select-none overflow-visible ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mx-wave-left-grad" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#FAFAF8" stopOpacity="0.12" />
          <stop offset="55%" stopColor="#FAFAF8" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#818CF8" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="mx-wave-right-grad" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#5146E5" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#CDF58C" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#CDF58C" stopOpacity="0.15" />
        </linearGradient>
        <linearGradient id="mx-wave-resolved-grad" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#FAFAF8" stopOpacity="0.35" />
          <stop offset="30%" stopColor="#818CF8" stopOpacity="1" />
          <stop offset="70%" stopColor="#CDF58C" stopOpacity="1" />
          <stop offset="100%" stopColor="#FAFAF8" stopOpacity="0.35" />
        </linearGradient>
      </defs>

      {/* Subtle baseline horizon */}
      <line
        x1="40"
        y1="60"
        x2="760"
        y2="60"
        stroke="#FFFFFF"
        strokeOpacity="0.1"
        strokeWidth="1"
        strokeDasharray="3 6"
      />

      {/* Voice A — Learner wave from left */}
      <path
        data-wave-left="true"
        d="M 20 60 C 90 12, 140 108, 210 60 C 260 26, 315 92, 370 60 C 385 51, 392 58, 400 60"
        stroke="url(#mx-wave-left-grad)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Voice B — Mentor wave from right */}
      <path
        data-wave-right="true"
        d="M 780 60 C 710 108, 660 12, 590 60 C 540 94, 485 28, 430 60 C 415 69, 408 62, 400 60"
        stroke="url(#mx-wave-right-grad)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Resolved single continuous conversation line (emerges 65–100%) */}
      <path
        data-wave-resolved="true"
        d="M 36 60 Q 400 60 764 60"
        stroke="url(#mx-wave-resolved-grad)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Central spark point where both voices align */}
      <circle
        data-wave-node="true"
        cx="400"
        cy="60"
        r="5"
        fill="#CDF58C"
        stroke="#0D1019"
        strokeWidth="2"
      />
      <circle
        data-wave-halo="true"
        cx="400"
        cy="60"
        r="16"
        stroke="#818CF8"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
    </svg>
  )
}
