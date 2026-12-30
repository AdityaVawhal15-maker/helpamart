import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, Briefcase, Crown, Layers, Menu, ShieldCheck, Users, X } from 'lucide-react'
import './concierge.css'

export interface ConciergeShellProps {
  eyebrow?: string
  title: string
  subtitle?: string
  backTo?: { label: string; to: string }
  actions?: ReactNode
  children: ReactNode
}

const ADMIN_LINKS = [
  { to: '/admin/mentor-concierge', label: 'Mentor Concierge', icon: Crown },
  { to: '/admin', label: 'Review Queue', icon: Users },
  { to: '/admin/careers', label: 'Careers ATS', icon: Briefcase },
  { to: '/admin/courses', label: 'Learning Studio', icon: Layers },
  { to: '/admin/meet', label: 'Google Meet', icon: ShieldCheck },
] as const

export function ConciergeShell({
  eyebrow = 'Private Administration',
  title,
  subtitle,
  backTo,
  actions,
  children,
}: ConciergeShellProps) {
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div className="hm-concierge pb-20">
      {/* Top Executive Concierge Navigation Strip */}
      <header className="border-b border-[#E5DDD5] bg-[#FAF7F2]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/admin/mentor-concierge"
              className="inline-flex items-center gap-2 font-display font-bold text-[15px] text-[#30121C] shrink-0"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#501C2B] text-[#FAF7F2] text-xs font-extrabold tracking-tight">
                HM
              </span>
              <span className="hidden sm:inline">Mentor Concierge</span>
            </Link>
            <span className="hidden md:inline-block h-4 w-px bg-[#D9CFC5]" aria-hidden="true" />
            <nav aria-label="Admin workspaces" className="hidden md:flex items-center gap-1">
              {ADMIN_LINKS.map(item => {
                const active =
                  item.to === '/admin/mentor-concierge'
                    ? pathname.startsWith('/admin/mentor-concierge')
                    : pathname === item.to
                const Icon = item.icon
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#501C2B] text-[#FAF7F2]'
                        : 'text-[#615D60] hover:text-[#201E20] hover:bg-[#F3EDE6]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/find-mentor"
              className="hidden sm:inline-flex items-center rounded-full border border-[#E5DDD5] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#201E20] hover:border-[#501C2B] transition-colors"
            >
              Public Directory ↗
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(v => !v)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#E5DDD5] bg-white text-[#201E20]"
              aria-label="Toggle admin navigation"
              aria-expanded={drawerOpen}
            >
              {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {drawerOpen && (
          <nav
            aria-label="Mobile admin navigation"
            className="md:hidden border-t border-[#E5DDD5] bg-[#FAF7F2] px-4 py-3 space-y-1"
          >
            {ADMIN_LINKS.map(item => {
              const Icon = item.icon
              const active =
                item.to === '/admin/mentor-concierge'
                  ? pathname.startsWith('/admin/mentor-concierge')
                  : pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setDrawerOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    active ? 'bg-[#501C2B] text-[#FAF7F2]' : 'text-[#201E20] hover:bg-[#F3EDE6]'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        )}
      </header>

      {/* Main Content Canvas */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-9">
        {backTo && (
          <Link
            to={backTo.to}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#501C2B] hover:underline mb-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            {backTo.label}
          </Link>
        )}

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-7 border-b border-[#E5DDD5]">
          <div className="min-w-0 max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#501C2B] mb-2">
              {eyebrow}
            </p>
            <h1 className="hmc-display hmc-headline-reveal text-[clamp(1.75rem,1.4rem+1.4vw,2.65rem)] font-bold leading-[1.12] text-[#201E20]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2.5 text-[15px] leading-relaxed text-[#615D60] max-w-[62ch]">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
        </div>

        <div className="pt-7">{children}</div>
      </div>
    </div>
  )
}
