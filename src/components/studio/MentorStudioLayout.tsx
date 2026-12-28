import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  HelpCircle,
  IndianRupee,
  LayoutDashboard,
  Megaphone,
  Menu,
  MessageSquareQuote,
  Palette,
  Settings,
  Share2,
  Sliders,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { GuidedProductTour, type TourStep } from './GuidedProductTour'
import { loadLocalTourPrefs, postStudentWorkspace, saveLocalTourPrefs } from '@/lib/studioApi'
import { StudioAvatar } from '@/components/studio/StudioAvatar'

const MENTOR_TOUR_STEPS: TourStep[] = [
  {
    id: 'overview',
    targetLabel: 'Studio Home',
    title: 'Your calm daily command center',
    body: 'See upcoming bookings, Google Meet links, learner goals, and verification status cleanly as soon as you open Studio.',
  },
  {
    id: 'profile',
    targetLabel: 'Public Page Studio',
    title: 'Customize your public mentor page',
    body: 'Switch surface themes, arrange optional portfolio sections, and preview both desktop and mobile layouts side by side.',
  },
  {
    id: 'services',
    targetLabel: 'Services & Availability',
    title: 'Manage sessions & booking hours',
    body: 'Set pricing (₹49+), adjust weekly hours or vacation blocks, and preview live slots the way learners see them.',
  },
  {
    id: 'analytics',
    targetLabel: 'Earnings & Testimonials',
    title: 'Real 70/30 earnings & verified reviews',
    body: 'Download ledger CSV exports and respond to or feature reviews submitted only after completed sessions.',
  },
  {
    id: 'share',
    targetLabel: 'Share & Content Studio',
    title: 'Share QR cards and session posters',
    body: 'Export high-resolution share graphics and copy ready captions once your mentor profile is approved.',
  },
]

const SIDEBAR_STORAGE_KEY = 'helpamart.studio.sidebarCollapsed'

export interface MentorStudioLayoutProps {
  title?: string
  subtitle?: string
  upcomingCount?: number
  reviewCount?: number
  actions?: ReactNode
  children: ReactNode
}

export function MentorStudioLayout({
  title,
  subtitle,
  upcomingCount = 0,
  reviewCount = 0,
  actions,
  children,
}: MentorStudioLayoutProps) {
  const { user, mentor } = useAuth()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState(false)
  const [tourOpen, setTourOpen] = useState(false)
  const [tourStep, setTourStep] = useState(0)

  const isPublished = mentor?.status === 'published' && mentor?.verificationState === 'approved'
  const publicUrl = isPublished && mentor?.slug ? `https://helpamart.com/mentor/${mentor.slug}` : ''

  useEffect(() => {
    if (!user?.id) return
    const cached = loadLocalTourPrefs(user.id)
    if (cached?.tour_mentor_status) return
    // Only auto-offer gently on first Overview visit if mentor never saw it
    if (location.pathname === '/mentor-dashboard' && !cached?.tour_mentor_status) {
      // Keep non-intrusive: let banner button or first-time cue launch unless completed
    }
  }, [user?.id, location.pathname])

  function toggleCollapsed() {
    setCollapsed(c => {
      const next = !c
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0')
      } catch { /* ignore */ }
      return next
    })
  }

  function handleTourSave(status: 'completed' | 'dismissed') {
    setTourOpen(false)
    if (!user?.id) return
    saveLocalTourPrefs(user.id, { tour_mentor_status: status })
    void postStudentWorkspace({ action: 'save_preferences', tourMentorStatus: status }).catch(() => null)
  }

  async function copyPublicLink() {
    if (!publicUrl) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopiedUrl(true)
      setTimeout(() => setCopiedUrl(false), 2000)
    } catch { /* ignore clipboard errors */ }
  }

  const greeting = useMemo(() => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }, [])

  const navGroups = useMemo(
    () => [
      {
        heading: 'Workspace',
        items: [
          { to: '/mentor-dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
          { to: '/mentor-dashboard/bookings', label: 'Bookings', icon: Users, badge: upcomingCount || undefined },
          { to: '/mentor-dashboard/availability', label: 'Calendar & Hours', icon: CalendarClock },
        ],
      },
      {
        heading: 'Public Page',
        items: [
          { to: '/mentor-dashboard/profile', label: 'Profile Studio', icon: Palette },
          { to: '/mentor-dashboard/services', label: 'Services', icon: Sliders },
          { to: '/mentor-dashboard/announcements', label: 'Announcements', icon: Megaphone },
          { to: '/mentor-dashboard/testimonials', label: 'Testimonials', icon: MessageSquareQuote, badge: reviewCount || undefined },
        ],
      },
      {
        heading: 'Growth',
        items: [
          { to: '/mentor-dashboard/analytics', label: 'Analytics', icon: BarChart3 },
          { to: '/mentor-dashboard/earnings', label: 'Earnings (70/30)', icon: IndianRupee },
          { to: '/mentor-dashboard/share', label: 'Share & Grow', icon: Share2 },
          { to: '/mentor-dashboard/content', label: 'Content Studio', icon: Sparkles },
        ],
      },
      {
        heading: 'Studio',
        items: [
          { to: '/mentor-dashboard/resources', label: 'Resources', icon: BookOpen },
          { to: '/mentor-dashboard/settings', label: 'Settings', icon: Settings },
          { to: '/mentor-dashboard/help', label: 'Help & Guide', icon: HelpCircle },
        ],
      },
    ],
    [upcomingCount, reviewCount],
  )

  const renderNav = (compact: boolean) => (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-5">
        {/* Mentor card mini */}
        <div className={`flex items-center gap-3 rounded-2xl border border-[#E5E8EF] bg-[#FAF8F5] p-2.5 ${compact ? 'justify-center' : ''}`}>
          <StudioAvatar
            src={mentor?.photoUrl}
            name={mentor?.name || user?.name || 'Mentor'}
            className="h-9 w-9 rounded-xl"
            textClassName="text-xs font-bold"
          />
          {!compact && (
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#151A24]">
                {mentor?.name || user?.name || 'Mentor Studio'}
              </p>
              <p className="truncate text-[11px] font-medium text-[#126B65]">
                {isPublished
                  ? 'Live Mentor'
                  : mentor?.verificationState
                    ? mentor.verificationState.replace('_', ' ')
                    : 'Draft Studio'}
              </p>
            </div>
          )}
        </div>

        <nav aria-label="Mentor Studio navigation" className="space-y-4">
          {navGroups.map(group => (
            <div key={group.heading}>
              {!compact && (
                <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#7A8496]">
                  {group.heading}
                </p>
              )}
              <ul className="mt-1.5 space-y-0.5">
                {group.items.map(item => {
                  const Icon = item.icon
                  const isActive = item.exact
                    ? location.pathname === item.to
                    : location.pathname.startsWith(item.to)
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        title={compact ? item.label : undefined}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                          compact ? 'justify-center px-2' : 'justify-between'
                        } ${
                          isActive
                            ? 'bg-[#172B4D] font-semibold text-white shadow-xs'
                            : 'text-[#364153] hover:bg-[#F1F4F9] hover:text-[#151A24]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          {!compact && <span className="truncate">{item.label}</span>}
                        </span>
                        {!compact && item.badge ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isActive ? 'bg-white/20 text-white' : 'bg-[#E0F4EC] text-[#126B65]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Switch to Learner View + Collapse */}
      <div className="mt-6 space-y-2 border-t border-[#E5E8EF] pt-3">
        <Link
          to="/dashboard"
          title={compact ? 'Student Dashboard' : undefined}
          className={`flex items-center gap-2 rounded-xl border border-[#DCE1EC] bg-white px-3 py-2 text-xs font-medium text-[#364153] hover:border-[#172B4D] hover:text-[#172B4D] ${
            compact ? 'justify-center px-2' : ''
          }`}
        >
          <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!compact && <span>Student Dashboard</span>}
        </Link>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#5C6678] hover:bg-[#F1F4F9]"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!compact && <span>Collapse menu</span>}
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#F8F9FB] text-[#151A24]">
      <div className="flex">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden lg:block shrink-0 border-r border-[#E2E6EF] bg-white transition-all duration-200 ${
            collapsed ? 'w-[76px]' : 'w-[252px]'
          }`}
        >
          <div className="sticky top-[72px] max-h-[calc(100vh-72px)] overflow-y-auto">
            {renderNav(collapsed)}
          </div>
        </aside>

        {/* Mobile Drawer Overlay */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#151A24]/45"
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 w-[276px] max-w-[85vw] overflow-y-auto bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E5E8EF] px-4 py-3">
                <span className="font-display text-sm font-semibold text-[#172B4D]">Mentor Studio</span>
                <button
                  type="button"
                  aria-label="Close Studio menu"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5C6678]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderNav(false)}
            </aside>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <div className="min-w-0 flex-1">
          {/* Studio Header Bar */}
          <header className="border-b border-[#E2E6EF] bg-white px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  aria-label="Open Mentor Studio navigation"
                  onClick={() => setMobileOpen(true)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE1EC] bg-[#FAF8F5] text-[#172B4D] lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate font-display text-lg font-semibold text-[#151A24] sm:text-2xl">
                    {title || `${greeting}, ${(mentor?.name || user?.name || 'Mentor').split(' ')[0]}`}
                  </h1>
                  {subtitle && <p className="mt-0.5 text-xs text-[#5C6678] sm:text-sm">{subtitle}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {publicUrl ? (
                  <>
                    <button
                      type="button"
                      onClick={copyPublicLink}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#CBD3E1] bg-white px-3.5 text-xs font-semibold text-[#151A24] hover:border-[#172B4D]"
                    >
                      {copiedUrl ? <Check className="h-3.5 w-3.5 text-[#126B65]" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedUrl ? 'Copied URL' : 'Copy profile link'}
                    </button>
                    <Link
                      to={`/mentor/${mentor?.slug}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#E0F4EC] px-3.5 text-xs font-semibold text-[#126B65] hover:bg-[#CCEFE0]"
                    >
                      View public page
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </>
                ) : (
                  <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-semibold text-[#92400E]">
                    {mentor?.verificationState === 'submitted' || mentor?.verificationState === 'under_review'
                      ? 'Pending verification — link activates on approval'
                      : 'Private Studio Draft'}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setTourStep(0)
                    setTourOpen(true)
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#DCE1EC] bg-[#FAF8F5] px-3 text-xs font-medium text-[#364153] hover:border-[#172B4D]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#172B4D]" aria-hidden="true" />
                  <span className="hidden sm:inline">Studio tour</span>
                </button>
                {actions}
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>

      <GuidedProductTour
        open={tourOpen}
        stepIndex={tourStep}
        steps={MENTOR_TOUR_STEPS}
        audienceLabel="Mentor Studio Guide"
        onStepChange={setTourStep}
        onSkip={() => handleTourSave('dismissed')}
        onComplete={() => handleTourSave('completed')}
      />
    </div>
  )
}
