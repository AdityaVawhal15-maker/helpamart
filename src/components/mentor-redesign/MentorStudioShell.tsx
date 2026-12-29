import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Check,
  Clock,
  Copy,
  HelpCircle,
  IndianRupee,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Share2,
  User,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { MentorPortrait } from './MentorPortrait'
import type { Mentor } from '@/types'
import './editorialMentor.css'

interface NavGroup {
  label: string
  items: Array<{
    to: string
    label: string
    icon: ReactNode
    end?: boolean
  }>
}

const STUDIO_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/mentor-dashboard', label: 'Overview', icon: <LayoutDashboard className="h-[18px] w-[18px]" />, end: true },
      { to: '/mentor-dashboard/bookings', label: 'Bookings', icon: <Calendar className="h-[18px] w-[18px]" /> },
      { to: '/mentor-dashboard/availability', label: 'Calendar', icon: <Clock className="h-[18px] w-[18px]" /> },
      { to: '/mentor-dashboard/services', label: 'Services', icon: <Layers className="h-[18px] w-[18px]" /> },
    ],
  },
  {
    label: 'My Public Page',
    items: [
      { to: '/mentor-dashboard/profile', label: 'Edit profile', icon: <User className="h-[18px] w-[18px]" />, end: true },
      { to: '/mentor-dashboard/profile?section=appearance', label: 'Appearance', icon: <Palette className="h-[18px] w-[18px]" /> },
      { to: '/mentor-dashboard/profile?section=share', label: 'Share profile', icon: <Share2 className="h-[18px] w-[18px]" /> },
    ],
  },
  {
    label: 'Business',
    items: [
      { to: '/mentor-dashboard/earnings', label: 'Earnings', icon: <IndianRupee className="h-[18px] w-[18px]" /> },
      { to: '/mentor-dashboard/analytics', label: 'Analytics', icon: <BarChart3 className="h-[18px] w-[18px]" /> },
    ],
  },
]

function getTimeGreeting(): string {
  const hr = new Date().getHours()
  if (hr < 12) return 'Good morning'
  if (hr < 17) return 'Good afternoon'
  return 'Good evening'
}

export function statusLabelForMentor(mentor: Mentor): { label: string; tone: 'published' | 'review' | 'draft' } {
  if (mentor.status === 'published' && mentor.verificationState === 'approved') {
    return { label: 'Live & Published', tone: 'published' }
  }
  if (mentor.verificationState === 'submitted' || mentor.verificationState === 'under_review') {
    return { label: 'In Review', tone: 'review' }
  }
  if (mentor.verificationState === 'changes_requested') {
    return { label: 'Needs Updates', tone: 'review' }
  }
  return { label: 'Draft Mode', tone: 'draft' }
}

export interface MentorStudioShellProps {
  mentor: Mentor
  summaryLine?: string
  title?: string
  children: ReactNode
}

export function MentorStudioShell({
  mentor,
  summaryLine,
  title,
  children,
}: MentorStudioShellProps) {
  const { logout } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const drawerRef = useRef<HTMLDialogElement>(null)
  const pressedOutsideRef = useRef(false)

  useEffect(() => {
    const dialog = drawerRef.current
    if (!dialog) return
    if (drawerOpen) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [drawerOpen])

  const firstName = mentor.name?.trim().split(/\s+/)[0] || 'Mentor'
  const greeting = `${getTimeGreeting()}, ${firstName}.`
  const badge = statusLabelForMentor(mentor)
  const isPublished = mentor.status === 'published'
  const publicUrl =
    typeof window !== 'undefined' && mentor.slug
      ? `${window.location.origin}/mentor/${mentor.slug}`
      : `https://helpamart.com/mentor/${mentor.slug}`

  async function handleCopyLink() {
    if (!isPublished) {
      toast('Your public link becomes active once your profile is approved and published.', 'info')
      return
    }
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      toast('Public profile link copied.', 'success')
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast('Copy unavailable—open your public page to copy its URL.', 'error')
    }
  }

  function renderNavItems(onClickItem?: () => void) {
    return (
      <div className="space-y-5">
        {STUDIO_NAV_GROUPS.map(group => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#615D60]">
                {group.label}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map(item => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onClickItem}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) => {
                      const queryMatch =
                        typeof window !== 'undefined' &&
                        item.to.includes('?section=') &&
                        window.location.pathname + window.location.search === item.to
                      const isMainEdit =
                        item.to === '/mentor-dashboard/profile' &&
                        typeof window !== 'undefined' &&
                        window.location.pathname === '/mentor-dashboard/profile' &&
                        !window.location.search.includes('section=')
                      const resolvedActive = item.to.includes('?section=')
                        ? queryMatch
                        : item.to === '/mentor-dashboard/profile'
                          ? isMainEdit
                          : isActive
                      return `group flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-[14px] font-medium transition-colors ${
                        resolvedActive
                          ? 'bg-[#E8CDD0]/55 text-[#501C2B] font-semibold'
                          : 'text-[#615D60] hover:bg-[#F3EDE6] hover:text-[#201E20]'
                      } ${collapsed ? 'justify-center px-0' : ''}`
                    }}
                  >
                    <span className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5">
                      {item.icon}
                    </span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="pt-3 border-t border-[#E6DFDA] space-y-1">
          <Link
            to="/dashboard"
            onClick={onClickItem}
            title={collapsed ? 'Learner Dashboard' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 min-h-[42px] text-[13.5px] font-medium text-[#615D60] hover:bg-[#F3EDE6] hover:text-[#201E20] transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Learner Dashboard</span>}
          </Link>

          <Link
            to="/help"
            onClick={onClickItem}
            title={collapsed ? 'Help & support' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 min-h-[42px] text-[13.5px] font-medium text-[#615D60] hover:bg-[#F3EDE6] hover:text-[#201E20] transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Help &amp; support</span>}
          </Link>

          <button
            type="button"
            onClick={async () => {
              await logout()
              navigate('/')
            }}
            title={collapsed ? 'Sign out' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 min-h-[42px] text-[13.5px] font-medium text-[#722F42] hover:bg-[#E7C5C3]/35 transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Sign out</span>}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="hm-ms-scope min-h-screen bg-[#FAF7F2] text-[#201E20] pt-[68px] pb-24 lg:pb-12">
      <div className="mx-auto max-w-[1440px] flex items-start">
        {/* Desktop Collapsible Studio Sidebar */}
        <aside
          aria-label="Mentor Studio navigation"
          className={`hidden lg:flex flex-col shrink-0 sticky top-[68px] h-[calc(100svh-68px)] border-r border-[#E6DFDA] bg-[#FFFFFF] transition-[width] duration-200 overflow-y-auto hm-no-scrollbar ${
            collapsed ? 'w-[76px] px-2.5 py-5' : 'w-[248px] px-4 py-5'
          }`}
        >
          {/* Studio Identity */}
          <div className={`flex items-center justify-between gap-2 pb-4 mb-4 border-b border-[#E6DFDA] ${collapsed ? 'justify-center' : ''}`}>
            {!collapsed && (
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/brand/helpamart-monogram.svg"
                  alt=""
                  width={26}
                  height={25}
                  className="h-6 w-auto shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display text-[13.5px] font-bold text-[#201E20] leading-tight">
                    Mentor Studio
                  </p>
                  <p className="text-[11px] font-semibold text-[#722F42] truncate">
                    {badge.label}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setCollapsed(c => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#615D60] hover:bg-[#F3EDE6] hover:text-[#201E20] transition-colors shrink-0 cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Mentor Mini Card */}
          <div className={`flex items-center gap-3 mb-5 ${collapsed ? 'justify-center' : ''}`}>
            <MentorPortrait
              src={mentor.photoUrl}
              name={mentor.name}
              identifier={mentor.slug || mentor.id}
              variant="avatar"
              className="h-10 w-10 rounded-xl text-[14px]"
            />
            {!collapsed && (
              <div className="min-w-0">
                <p className="font-display text-[14px] font-bold text-[#201E20] truncate">
                  {mentor.name}
                </p>
                <p className="text-[12px] text-[#615D60] truncate">
                  {mentor.role || 'Mentor'}
                </p>
              </div>
            )}
          </div>

          {!collapsed && (
            <Link
              to="/mentor-dashboard/services?new=1"
              className="hm-ed-btn-primary !min-h-[42px] !rounded-xl !text-[13.5px] mb-5 w-full"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create session</span>
            </Link>
          )}

          {renderNavItems()}
        </aside>

        {/* Main Studio Canvas */}
        <main id="main-content" className="flex-1 min-w-0 px-4 sm:px-7 lg:px-10 py-7 sm:py-8">
          {/* Personalised Studio Top Header */}
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 mb-7 border-b border-[#E6DFDA]">
            <div>
              <h1 className="font-display text-[28px] sm:text-[34px] lg:text-[38px] font-bold tracking-[-0.03em] leading-[1.1] text-[#201E20]">
                {title || greeting}
              </h1>
              {summaryLine && (
                <p className="mt-1.5 text-[15px] text-[#615D60]">{summaryLine}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyLink}
                className="hm-ed-btn-secondary !min-h-[42px] !px-4 !text-[13.5px]"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-[#501C2B]" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{copied ? 'Link copied' : 'Copy profile link'}</span>
              </button>

              {isPublished && mentor.slug ? (
                <Link
                  to={`/mentor/${mentor.slug}`}
                  className="hm-ed-btn-primary !min-h-[42px] !px-4 !text-[13.5px]"
                >
                  <span>View public page</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <span className="inline-flex items-center rounded-xl bg-[#F3EDE6] border border-[#E6DFDA] px-3.5 min-h-[42px] text-[13px] font-semibold text-[#501C2B]">
                  {badge.label}
                </span>
              )}
            </div>
          </header>

          {children}
        </main>
      </div>

      {/* Mobile Bottom Studio Navigation Bar */}
      <nav
        aria-label="Mobile Mentor Studio navigation"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[#E6DFDA] bg-[#FFFFFF]/95 backdrop-blur-xs px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {[
            { to: '/mentor-dashboard', label: 'Home', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
            { to: '/mentor-dashboard/bookings', label: 'Bookings', icon: <Calendar className="h-4 w-4" /> },
            { to: '/mentor-dashboard/services?new=1', label: 'Create', icon: <Plus className="h-4 w-4" /> },
            { to: '/mentor-dashboard/availability', label: 'Calendar', icon: <Clock className="h-4 w-4" /> },
          ].map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center rounded-xl py-1.5 min-h-[46px] text-[11px] font-semibold ${
                  isActive ? 'text-[#501C2B] bg-[#F3EDE6]' : 'text-[#615D60]'
                }`
              }
            >
              {item.icon}
              <span className="mt-0.5">{item.label}</span>
            </NavLink>
          ))}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            aria-label="More Mentor Studio sections"
            className="flex flex-col items-center justify-center rounded-xl py-1.5 min-h-[46px] text-[11px] font-semibold text-[#615D60] cursor-pointer"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
            <span className="mt-0.5">More</span>
          </button>
        </div>
      </nav>

      {/* Accessible Mobile Studio Navigation Drawer */}
      <dialog
        ref={drawerRef}
        aria-labelledby="studio-drawer-title"
        onCancel={e => {
          e.preventDefault()
          setDrawerOpen(false)
        }}
        onPointerDown={e => {
          const r = e.currentTarget.getBoundingClientRect()
          pressedOutsideRef.current =
            e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        }}
        onPointerUp={e => {
          const r = e.currentTarget.getBoundingClientRect()
          const out =
            e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
          if (pressedOutsideRef.current && out) setDrawerOpen(false)
          pressedOutsideRef.current = false
        }}
        className="hm-filter-drawer"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-[#E6DFDA] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <img src="/brand/helpamart-monogram.svg" alt="" width={24} height={24} className="h-6 w-auto" />
              <h1 id="studio-drawer-title" className="font-display text-[17px] font-bold text-[#201E20]">
                Mentor Studio
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close Mentor Studio menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6DFDA] text-[#201E20] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-5">
            {renderNavItems(() => setDrawerOpen(false))}
          </div>
        </div>
      </dialog>
    </div>
  )
}
