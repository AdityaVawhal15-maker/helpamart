import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Calendar,
  Compass,
  LayoutDashboard,
  Menu,
  MessageSquareQuote,
  Settings,
  Sparkles,
  Target,
  User,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { GuidedProductTour, type TourStep } from './GuidedProductTour'
import { loadLocalTourPrefs, postStudentWorkspace, saveLocalTourPrefs } from '@/lib/studioApi'

const STUDENT_TOUR_STEPS: TourStep[] = [
  {
    id: 'discover',
    targetLabel: 'Overview & Goals',
    title: 'Pick what you want to figure out next',
    body: 'Choose a personal learning goal or explore mentors by what you need right now—career clarity, mock interviews, or project feedback.',
  },
  {
    id: 'saved',
    targetLabel: 'Saved Mentors',
    title: 'Bookmark mentors while comparing options',
    body: 'Save mentors from Discovery or any profile page so you can revisit and book when your schedule matches.',
  },
  {
    id: 'bookings',
    targetLabel: 'My Bookings',
    title: 'Google Meet links & reminders in one spot',
    body: 'Find every upcoming session, download .ics calendar invites, or add a verified review once a session finishes.',
  },
  {
    id: 'resources',
    targetLabel: 'Learning Resources',
    title: 'Explore Courses, Udaan 30 & Guides',
    body: 'Access Helpamart programs alongside your 1:1 sessions cleanly from the left workspace bar.',
  },
]

export interface StudentDashboardLayoutProps {
  title?: string
  subtitle?: string
  savedCount?: number
  goalsCount?: number
  actions?: ReactNode
  children: ReactNode
}

export function StudentDashboardLayout({
  title,
  subtitle,
  savedCount,
  goalsCount,
  actions,
  children,
}: StudentDashboardLayoutProps) {
  const { user, mentor } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [tourOpen, setTourOpen] = useState(false)
  const [tourStep, setTourStep] = useState(0)

  const displayName = (user?.name || 'Learner').split(' ')[0]

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
    { to: '/dashboard/bookings', label: 'My Bookings', icon: Calendar },
    { to: '/dashboard/saved', label: 'Saved Mentors', icon: Bookmark, badge: savedCount || undefined },
    { to: '/dashboard/goals', label: 'My Goals', icon: Target, badge: goalsCount || undefined },
    { to: '/dashboard/reviews', label: 'Session Reviews', icon: MessageSquareQuote },
    { to: '/dashboard/resources', label: 'Learning Resources', icon: BookOpen },
    { to: '/dashboard/profile', label: 'Profile', icon: User },
    { to: '/dashboard/settings', label: 'Settings', icon: Settings },
  ]

  function saveTour(status: 'completed' | 'dismissed') {
    setTourOpen(false)
    if (!user?.id) return
    saveLocalTourPrefs(user.id, { tour_student_status: status })
    void postStudentWorkspace({ action: 'save_preferences', tourStudentStatus: status }).catch(() => null)
  }

  const cachedTourDone = user?.id ? Boolean(loadLocalTourPrefs(user.id)?.tour_student_status) : true

  const renderSidebar = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E5E8EF] bg-[#FAF8F5] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#126B65]">Learning Space</p>
          <p className="mt-1 truncate font-display text-sm font-semibold text-[#151A24]">
            {user?.name || 'Helpamart Member'}
          </p>
          <p className="truncate text-[11px] text-[#5C6678]">{user?.email}</p>
        </div>

        <nav aria-label="Student dashboard navigation">
          <ul className="space-y-1">
            {navItems.map(item => {
              const Icon = item.icon
              const active = item.exact
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to)
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium transition ${
                      active
                        ? 'bg-[#172B4D] font-semibold text-white'
                        : 'text-[#364153] hover:bg-[#F1F4F9] hover:text-[#151A24]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-[#E0F4EC] text-[#126B65]'}`}>
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>

      <div className="mt-6 space-y-2 border-t border-[#E5E8EF] pt-4">
        <Link
          to="/find-mentor"
          className="flex items-center justify-between rounded-xl bg-[#E0F4EC] px-3.5 py-2.5 text-xs font-semibold text-[#0E554F] hover:bg-[#CCEFE0]"
        >
          <span className="flex items-center gap-2">
            <Compass className="h-4 w-4" /> Find a Mentor
          </span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
        {mentor ? (
          <Link
            to="/mentor-dashboard"
            className="flex items-center justify-between rounded-xl border border-[#DCE1EC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#172B4D] hover:border-[#172B4D]"
          >
            <span>Open Mentor Studio</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <Link
            to="/become-a-mentor"
            className="flex items-center justify-between rounded-xl border border-[#DCE1EC] bg-white px-3.5 py-2.5 text-xs font-medium text-[#4F596B] hover:border-[#172B4D] hover:text-[#172B4D]"
          >
            <span>Share what you know</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </div>
  )

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#F8F9FB] text-[#151A24]">
      <div className="flex">
        <aside className="hidden lg:block w-[252px] shrink-0 border-r border-[#E2E6EF] bg-white">
          <div className="sticky top-[72px] max-h-[calc(100vh-72px)] overflow-y-auto">{renderSidebar()}</div>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-[#151A24]/45" onClick={() => setMobileOpen(false)} />
            <aside className="relative z-10 w-[276px] max-w-[85vw] overflow-y-auto bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E5E8EF] px-4 py-3">
                <span className="font-display text-sm font-semibold text-[#172B4D]">My Learning Space</span>
                <button type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-full text-[#5C6678]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderSidebar()}
            </aside>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <header className="border-b border-[#E2E6EF] bg-white px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  aria-label="Open Student navigation"
                  onClick={() => setMobileOpen(true)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE1EC] bg-[#FAF8F5] text-[#172B4D] lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate font-display text-lg font-semibold text-[#151A24] sm:text-2xl">
                    {title || `Welcome, ${displayName}`}
                  </h1>
                  {subtitle && <p className="mt-0.5 text-xs text-[#5C6678] sm:text-sm">{subtitle}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTourStep(0)
                    setTourOpen(true)
                  }}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition ${
                    !cachedTourDone
                      ? 'border-[#126B65] bg-[#E0F4EC] text-[#126B65]'
                      : 'border-[#DCE1EC] bg-[#FAF8F5] text-[#364153] hover:border-[#172B4D]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Dashboard guide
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
        steps={STUDENT_TOUR_STEPS}
        audienceLabel="Student Workspace Tour"
        onStepChange={setTourStep}
        onSkip={() => saveTour('dismissed')}
        onComplete={() => saveTour('completed')}
      />
    </div>
  )
}
