import { useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  Brain,
  Briefcase,
  Code2,
  Compass,
  GraduationCap,
  Layers,
  MessageCircle,
  Minus,
  Plus,
  Rocket,
  Sparkles,
} from 'lucide-react'
import type { MentorTheme } from './mentorTheme'

const ICON_RULES: Array<{ test: RegExp; Icon: typeof Compass }> = [
  { test: /\b(ai|ml|machine|data|llm|deep|neural)\b/i, Icon: Brain },
  { test: /\b(software|engineer|code|system|tech|web|stack|backend|frontend)\b/i, Icon: Code2 },
  { test: /\b(startup|venture|founder|entrepreneur|business|finance|economics)\b/i, Icon: Rocket },
  { test: /\b(design|creative|portfolio|brand|ui|ux|editorial)\b/i, Icon: Layers },
  { test: /\b(education|jee|neet|exam|academic|study|research|admission)\b/i, Icon: GraduationCap },
  { test: /\b(communication|speaking|writing|interview|story|coach)\b/i, Icon: MessageCircle },
  { test: /\b(career|leadership|product|strategy|growth|management)\b/i, Icon: Briefcase },
]

function pickIcon(label: string) {
  for (const rule of ICON_RULES) {
    if (rule.test.test(label)) return rule.Icon
  }
  return Sparkles
}

function consolidateExpertise(categories: string[], skills: string[]): string[] {
  const seen = new Set<string>()
  const output: string[] = []
  const normalized = (val: string) =>
    val.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim()

  for (const raw of [...skills, ...categories]) {
    const clean = (raw || '').trim()
    if (!clean) continue
    const key = normalized(clean)
    if (!key || seen.has(key)) continue
    const isUmbrellaDuplicate =
      (key === 'ai and ml' && seen.has('ai and machine learning')) ||
      (key === 'ai and machine learning' && seen.has('ai and ml'))
    if (isUmbrellaDuplicate) continue
    seen.add(key)
    output.push(clean)
  }
  return output
}

export interface MentorExpertiseSectionProps {
  categories: string[]
  skills: string[]
  theme: MentorTheme
}

export function MentorExpertiseSection({
  categories,
  skills,
  theme,
}: MentorExpertiseSectionProps) {
  const [expanded, setExpanded] = useState(false)
  const reduceMotion = useReducedMotion()

  const consolidated = useMemo(
    () => consolidateExpertise(categories, skills),
    [categories, skills],
  )

  if (consolidated.length === 0) return null

  const primary = consolidated.slice(0, 6)
  const remaining = consolidated.slice(6)

  return (
    <section aria-labelledby="expertise-heading" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#E5E5DE]">
        <div>
          <p
            className="text-[11px] font-bold uppercase tracking-[0.16em] mb-1.5"
            style={{ color: theme.deep }}
          >
            Focus areas
          </p>
          <h2 id="expertise-heading" className="font-display font-bold text-[24px] sm:text-[26px] tracking-[-0.025em] text-[#171917]">
            What we can work on together
          </h2>
        </div>

        {remaining.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(v => !v)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5DE] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#171917] hover:border-[#171917]/40 transition-colors cursor-pointer"
          >
            {expanded ? (
              <>
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Show fewer</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Explore all expertise ({consolidated.length})</span>
              </>
            )}
          </button>
        )}
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1">
        {primary.map((topic, idx) => {
          const Icon = pickIcon(topic)
          return (
            <li
              key={topic}
              className="flex items-center gap-3.5 py-3.5 border-b border-[#E5E5DE]/80"
            >
              <span
                className="font-display text-[12px] font-bold tabular-nums w-6 shrink-0"
                style={{ color: theme.deep }}
              >
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: theme.surfaceSoft,
                  borderColor: theme.border,
                  color: theme.deep,
                }}
              >
                <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </span>
              <span className="font-display font-semibold text-[14.5px] text-[#171917] leading-snug">
                {topic}
              </span>
            </li>
          )
        })}
      </ol>

      <AnimatePresence initial={false}>
        {expanded && remaining.length > 0 && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-2 flex flex-wrap gap-2">
              {remaining.map(topic => (
                <span
                  key={topic}
                  className="rounded-full border px-3 py-1.5 text-[12.5px] font-medium text-[#171917]"
                  style={{
                    backgroundColor: theme.surfaceSoft,
                    borderColor: theme.border,
                  }}
                >
                  {topic}
                </span>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
