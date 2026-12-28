import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Menu,
  Search,
  X,
} from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '@/context/AuthContext'
import { useI18n } from '@/i18n'
import { HelpamartLogo } from './HelpamartLogo'
import { LanguageSelector } from './ui/LanguageSelector'
import { NotificationBell } from './ui/NotificationBell'

const EXPLORE_ITEMS = [
  {
    title: 'Learning Studio (Courses)',
    desc: 'Practical learning experiences starting with the ₹9 AI course.',
    to: '/courses',
  },
  {
    title: 'Direction Finder',
    desc: 'Rule-based guide to pick the Helpamart format that fits your stage.',
    to: '/direction-finder',
  },
  {
    title: 'Human Library',
    desc: 'Editorial stories of real, approved mentors on Helpamart.',
    to: '/human-library',
  },
  {
    title: 'How Helpamart Works',
    desc: 'From finding someone relevant to leaving with clear next steps.',
    to: '/how-it-works',
  },
  {
    title: 'Stories & Progress',
    desc: 'Illustrative journeys showing how one honest conversation shifts momentum.',
    to: '/stories',
  },
  {
    title: 'Community Circles',
    desc: 'Ask open questions and learn from shared community perspectives.',
    to: '/community',
  },
  {
    title: 'About Helpamart',
    desc: 'Our human-first philosophy, standards, and vision for guidance.',
    to: '/about',
  },
  {
    title: 'Session Pricing',
    desc: 'Transparent session structure and mentor pricing overview.',
    to: '/pricing',
  },
  {
    title: 'Careers at Helpamart',
    desc: 'Explore Founding Interns opportunities and help build mentorship for India.',
    to: '/careers',
  },
  {
    title: 'Help & Support',
    desc: 'Answers on bookings, mentor publishing, Udaan 30, and support.',
    to: '/help',
  },
]

const SEARCH_SUGGESTIONS = [
  'Career transitions',
  'Software architecture',
  'AI & data science',
  'Startup strategy',
  'Portfolio review',
  'Entrance exam planning',
]

type Props = { transparent?: boolean }

export default function Navbar({ transparent = false }: Props) {
  const { user, mentor, logout, administrator } = useAuth()
  const { t } = useI18n()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [exploreOpen, setExploreOpen] = useState(false)
  const [mobileExploreOpen, setMobileExploreOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const exploreRef = useRef<HTMLLIElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const searchDialogRef = useRef<HTMLDialogElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const mobileDialogRef = useRef<HTMLDialogElement>(null)

  const exploreMenuId = useId()
  const userMenuId = useId()
  const searchTitleId = useId()

  // Sticky transition on scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close menus on route change
  useEffect(() => {
    setMobileOpen(false)
    setExploreOpen(false)
    setUserMenuOpen(false)
  }, [pathname])

  // Keyboard shortcut Cmd/Ctrl+K and Escape handling for non-dialog menus
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExploreOpen(false)
        setUserMenuOpen(false)
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Close dropdowns on outside pointer down
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (exploreRef.current && !exploreRef.current.contains(target)) {
        setExploreOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  // Sync native <dialog> for search modal
  useEffect(() => {
    const dialog = searchDialogRef.current
    if (!dialog) return
    if (searchOpen) {
      if (!dialog.open) dialog.showModal()
      requestAnimationFrame(() => searchInputRef.current?.focus())
    } else if (dialog.open) {
      dialog.close()
    }
  }, [searchOpen])

  // Sync native <dialog> for mobile navigation drawer
  useEffect(() => {
    const dialog = mobileDialogRef.current
    if (!dialog) return
    if (mobileOpen) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [mobileOpen])

  // Light-dismiss pointer handler for <dialog> backdrop clicks (Safari fallback for closedby="any")
  function handleDialogPointerDown(
    e: React.PointerEvent<HTMLDialogElement>,
    close: () => void,
  ) {
    const rect = e.currentTarget.getBoundingClientRect()
    const outside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    if (outside) close()
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault()
    const clean = searchQuery.trim()
    setSearchOpen(false)
    setSearchQuery('')
    navigate(clean ? `/find-mentor?q=${encodeURIComponent(clean)}` : '/find-mentor')
  }

  async function handleLogout() {
    await logout()
    setUserMenuOpen(false)
    navigate('/')
  }

  const isTransparent = transparent && !scrolled && !mobileOpen && !exploreOpen
  const isExploreRoute = ['/courses', '/direction-finder', '/human-library', '/how-it-works', '/stories', '/community', '/about', '/pricing', '/careers', '/help'].some(p =>
    pathname.startsWith(p),
  )

  const initials = user?.name
    ? user.name
        .split(' ')
        .map(p => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '?'

  return (
    <>
      <header
        className={clsx(
          'fixed top-0 left-0 right-0 z-40 transition-all duration-300 ease-out',
          isTransparent
            ? 'bg-ivory/75 backdrop-blur-md border-b border-transparent'
            : 'bg-ivory/95 backdrop-blur-xl border-b border-warm-grey shadow-[0_6px_28px_rgba(21,21,21,0.04)]',
        )}
      >
        <a
          href="#main-content"
          className="visually-hidden fixed top-3 left-3 z-50 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white shadow-lg"
        >
          Skip to main content
        </a>

        <div className="mx-auto flex h-[72px] max-w-[90rem] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-10">
          {/* Left: Brand */}
          <Link
            to="/"
            className="shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-ink max-[360px]:scale-90 max-[360px]:origin-left"
            aria-label="Helpamart home"
          >
            <HelpamartLogo tone="dark" size="md" />
          </Link>

          {/* Center: Single semantic navigation landmark */}
          <nav aria-label="Primary" className="hidden lg:flex items-center">
            <ul className="flex items-center gap-1 rounded-full border border-ink/8 bg-white/80 px-1.5 py-1 shadow-[0_2px_10px_rgba(21,21,21,0.03)]">
              <li>
                <NavLink
                  to="/find-mentor"
                  className={({ isActive }) =>
                    clsx(
                      'relative inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.875rem] font-medium transition-colors',
                      isActive
                        ? 'bg-ink text-white'
                        : 'text-ink/80 hover:bg-ivory hover:text-ink',
                    )
                  }
                >
                  {t('nav.findMentor') || 'Find a Mentor'}
                </NavLink>
              </li>

              <li>
                <NavLink
                  to="/become-a-mentor"
                  className={({ isActive }) =>
                    clsx(
                      'relative inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.875rem] font-medium transition-colors',
                      isActive
                        ? 'bg-ink text-white'
                        : 'text-ink/80 hover:bg-ivory hover:text-ink',
                    )
                  }
                >
                  {t('nav.becomeAMentor') || 'Become a Mentor'}
                </NavLink>
              </li>

              <li>
                <NavLink
                  to="/udaan-30"
                  className={({ isActive }) =>
                    clsx(
                      'relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-[0.875rem] font-medium transition-colors',
                      isActive
                        ? 'bg-ink text-white'
                        : 'text-ink/80 hover:bg-ivory hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={clsx(
                          'h-2 w-2 rounded-full transition-colors',
                          isActive ? 'bg-lime' : 'bg-lime border border-ink/25',
                        )}
                        aria-hidden="true"
                      />
                      <span>{t('nav.udaan30') || 'Udaan 30'}</span>
                    </>
                  )}
                </NavLink>
              </li>

              <li
                ref={exploreRef}
                className="relative"
                onMouseEnter={() => setExploreOpen(true)}
                onMouseLeave={() => setExploreOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setExploreOpen(v => !v)}
                  aria-expanded={exploreOpen}
                  aria-controls={exploreMenuId}
                  className={clsx(
                    'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.875rem] font-medium transition-colors cursor-pointer',
                    exploreOpen || isExploreRoute
                      ? 'bg-lavender text-ink font-semibold'
                      : 'text-ink/80 hover:bg-ivory hover:text-ink',
                  )}
                >
                  <span>Explore</span>
                  <ChevronDown
                    className={clsx(
                      'h-3.5 w-3.5 transition-transform duration-200',
                      exploreOpen && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {exploreOpen && (
                    <motion.div
                      id={exploreMenuId}
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute left-1/2 top-full pt-2.5 -translate-x-1/2 w-[32rem] z-50"
                    >
                      <div className="rounded-3xl border border-warm-grey bg-white p-3 shadow-[0_24px_60px_rgba(21,21,21,0.12)]">
                        <div className="grid grid-cols-2 gap-1.5">
                          {EXPLORE_ITEMS.map(item => (
                            <Link
                              key={item.to}
                              to={item.to}
                              onClick={() => setExploreOpen(false)}
                              className="group rounded-2xl p-3.5 transition-colors hover:bg-ivory"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display text-sm font-semibold text-ink">
                                  {item.title}
                                </span>
                                <ArrowUpRight
                                  className="h-3.5 w-3.5 text-secondary opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                                  aria-hidden="true"
                                />
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-secondary">
                                {item.desc}
                              </p>
                            </Link>
                          ))}
                        </div>
                        <div className="mt-2 flex items-center justify-between rounded-2xl bg-lavender/45 px-4 py-3">
                          <div>
                            <p className="text-xs font-semibold text-ink">
                              Looking for structured 30-day guidance?
                            </p>
                            <p className="text-[0.75rem] text-secondary">
                              Explore the Udaan 30 roadmap and goal tracks.
                            </p>
                          </div>
                          <Link
                            to="/udaan-30"
                            onClick={() => setExploreOpen(false)}
                            className="inline-flex items-center gap-1 rounded-full bg-lime px-3.5 py-1.5 text-xs font-bold text-ink border border-ink/15 hover:bg-lime-deep transition-colors shrink-0"
                          >
                            Udaan 30 <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            </ul>
          </nav>

          {/* Right: Utilities & Primary Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search mentors and topics"
              className="hidden sm:inline-flex items-center gap-2 h-10 px-3 rounded-full border border-ink/12 bg-white/80 hover:bg-white hover:border-ink/30 text-sm text-secondary hover:text-ink transition-all cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 text-ink/70" aria-hidden="true" />
              <span className="hidden xl:inline text-xs font-medium">Search</span>
              <kbd className="hidden md:inline-flex items-center rounded bg-ivory px-1.5 py-0.5 text-[10px] font-medium text-secondary border border-warm-grey">
                ⌘K
              </kbd>
            </button>

            <LanguageSelector className="hidden sm:block" />

            {user && <div className="hidden min-[375px]:block"><NotificationBell /></div>}

            {user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen(v => !v)}
                  aria-expanded={userMenuOpen}
                  aria-controls={userMenuId}
                  className="flex items-center gap-2 rounded-full border border-ink/12 bg-white p-1 sm:pr-3 hover:border-ink/30 transition-all cursor-pointer"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-bold text-white overflow-hidden">
                    {user.photoUrl ? (
                      <img src={user.photoUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      initials
                    )}
                  </span>
                  <span className="hidden sm:inline max-w-[96px] truncate text-sm font-medium text-ink">
                    {user.name || 'Account'}
                  </span>
                  <ChevronDown
                    className={clsx(
                      'h-3.5 w-3.5 text-secondary transition-transform duration-200 hidden sm:block',
                      userMenuOpen && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      id={userMenuId}
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-warm-grey bg-white p-1.5 shadow-[0_20px_50px_rgba(21,21,21,0.12)] z-50"
                    >
                      <div className="px-3.5 py-2.5 border-b border-warm-grey mb-1">
                        <p className="text-[11px] uppercase tracking-wider text-secondary">
                          {t('nav.signedInAs') || 'Signed in as'}
                        </p>
                        <p className="text-sm font-semibold text-ink truncate">{user.name}</p>
                      </div>
                      {administrator && <UserMenuLink to="/admin" label="Admin Dashboard" onClick={() => setUserMenuOpen(false)} />}
                      <UserMenuLink
                        to="/dashboard"
                        label={t('nav.myDashboard') || 'My Dashboard'}
                        onClick={() => setUserMenuOpen(false)}
                      />
                      <UserMenuLink
                        to="/dashboard/bookings"
                        label={t('nav.myBookings') || 'My Bookings'}
                        onClick={() => setUserMenuOpen(false)}
                      />
                      <UserMenuLink
                        to="/dashboard/profile"
                        label={t('nav.profileSettings') || 'Profile Settings'}
                        onClick={() => setUserMenuOpen(false)}
                      />
                      <div className="my-1 h-px bg-warm-grey" />
                      {mentor ? (
                        <UserMenuLink
                          to="/mentor-dashboard"
                          label={t('nav.mentorDashboard') || 'Mentor Dashboard'}
                          onClick={() => setUserMenuOpen(false)}
                        />
                      ) : (
                        <UserMenuLink
                          to="/become-a-mentor"
                          label={t('nav.becomeAMentor') || 'Become a Mentor'}
                          onClick={() => setUserMenuOpen(false)}
                        />
                      )}
                      <div className="my-1 h-px bg-warm-grey" />
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left rounded-xl px-3.5 py-2 text-sm font-medium text-coral-deep hover:bg-ivory transition-colors cursor-pointer"
                      >
                        {t('nav.signOut') || 'Sign out'}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex items-center px-3.5 py-2 text-sm font-medium text-ink/80 hover:text-ink transition-colors rounded-full"
                >
                  {t('nav.signIn') || 'Sign in'}
                </Link>
                <Link
                  to="/signup"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-soft transition-all shadow-[0_4px_14px_rgba(21,21,21,0.14)] group"
                >
                  <span>{t('nav.getStarted') || 'Get Started'}</span>
                  <span
                    className="h-2 w-2 rounded-full bg-lime transition-transform group-hover:scale-125"
                    aria-hidden="true"
                  />
                </Link>
              </>
            )}

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/12 bg-white text-ink hover:bg-ivory transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Spacer for non-transparent pages */}
      {!transparent && <div className="h-[72px]" aria-hidden="true" />}

      {/* Native <dialog> Command Search Modal */}
      <dialog
        ref={searchDialogRef}
        aria-labelledby={searchTitleId}
        onCancel={e => {
          e.preventDefault()
          setSearchOpen(false)
        }}
        onPointerDown={e => handleDialogPointerDown(e, () => setSearchOpen(false))}
        className="mx-auto mt-20 w-[min(92vw,40rem)] rounded-3xl border border-warm-grey bg-white p-0 shadow-[0_30px_80px_rgba(21,21,21,0.22)]"
      >
        <div className="p-2">
          <h2 id={searchTitleId} className="visually-hidden">
            Search mentors and mentorship topics
          </h2>
          <search>
            <form onSubmit={submitSearch}>
              <div className="flex items-center gap-3 border-b border-warm-grey px-4 py-3">
                <Search className="h-5 w-5 text-ink/60 shrink-0" aria-hidden="true" />
                <label htmlFor="nav-command-search" className="visually-hidden">
                  What would you like guidance with?
                </label>
                <input
                  id="nav-command-search"
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="What would you like guidance with?"
                  className="flex-1 bg-transparent text-base text-ink placeholder:text-muted outline-none min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-secondary hover:bg-ivory hover:text-ink transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary mb-3">
                  Popular topics to explore
                </p>
                <div className="flex flex-wrap gap-2">
                  {SEARCH_SUGGESTIONS.map(topic => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false)
                        setSearchQuery('')
                        navigate(`/find-mentor?q=${encodeURIComponent(topic)}`)
                      }}
                      className="rounded-full border border-warm-grey bg-ivory px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-lime hover:border-ink/20 transition-colors cursor-pointer"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex justify-end">
                  <button type="submit" className="btn-ink !min-h-[42px] !py-2 !px-5 text-sm">
                    Search mentors <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </form>
          </search>
        </div>
      </dialog>

      {/* Native <dialog> Mobile Navigation Drawer */}
      <dialog
        ref={mobileDialogRef}
        aria-label="Mobile navigation"
        onCancel={e => {
          e.preventDefault()
          setMobileOpen(false)
        }}
        onPointerDown={e => handleDialogPointerDown(e, () => setMobileOpen(false))}
        className="ml-auto mr-0 my-0 h-dvh max-h-dvh w-[min(88vw,23rem)] border-l border-warm-grey bg-ivory p-0 shadow-2xl"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-[72px] items-center justify-between border-b border-warm-grey px-5">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              aria-label="Helpamart home"
            >
              <HelpamartLogo tone="dark" size="sm" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-warm-grey bg-white text-ink cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-2">
            <MobileNavLink
              to="/find-mentor"
              label={t('nav.findMentor') || 'Find a Mentor'}
              onClick={() => setMobileOpen(false)}
            />
            <MobileNavLink
              to="/become-a-mentor"
              label={t('nav.becomeAMentor') || 'Become a Mentor'}
              onClick={() => setMobileOpen(false)}
            />
            <MobileNavLink
              to="/udaan-30"
              label={t('nav.udaan30') || 'Udaan 30'}
              badge="30-Day"
              onClick={() => setMobileOpen(false)}
            />

            {/* Explore Expandable Group */}
            <div className="rounded-2xl border border-warm-grey bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setMobileExploreOpen(v => !v)}
                aria-expanded={mobileExploreOpen}
                className="flex w-full items-center justify-between px-4 py-3.5 text-base font-medium text-ink cursor-pointer"
              >
                <span>Explore</span>
                <ChevronDown
                  className={clsx(
                    'h-4 w-4 text-secondary transition-transform duration-200',
                    mobileExploreOpen && 'rotate-180',
                  )}
                  aria-hidden="true"
                />
              </button>
              {mobileExploreOpen && (
                <div className="border-t border-warm-grey px-2 py-2 space-y-1">
                  {EXPLORE_ITEMS.map(item => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-xl px-3 py-2.5 text-sm font-medium text-ink/85 hover:bg-ivory transition-colors"
                    >
                      {item.title}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false)
                  setSearchOpen(true)
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-warm-grey bg-white py-3 px-4 text-sm font-medium text-ink cursor-pointer"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Search</span>
              </button>
              <LanguageSelector showLabelOnMobile align="right" />
            </div>
          </div>

          <div className="border-t border-warm-grey bg-white p-5 space-y-3">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="btn-ink w-full"
                >
                  {user.name || 'My Dashboard'}
                </Link>
                {administrator && <Link to="/admin" onClick={()=>setMobileOpen(false)} className="btn-outline w-full">Admin Dashboard</Link>}
                {mentor && (
                  <Link
                    to="/mentor-dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="btn-outline w-full"
                  >
                    Mentor Dashboard
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2.5 text-sm font-medium text-coral-deep cursor-pointer"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="btn-ink w-full"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-outline w-full"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  )
}

function UserMenuLink({
  to,
  label,
  onClick,
}: {
  to: string
  label: string
  onClick: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="block rounded-xl px-3.5 py-2 text-sm font-medium text-ink/85 hover:bg-ivory hover:text-ink transition-colors"
    >
      {label}
    </Link>
  )
}

function MobileNavLink({
  to,
  label,
  badge,
  onClick,
}: {
  to: string
  label: string
  badge?: string
  onClick: () => void
}) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        clsx(
          'flex items-center justify-between rounded-2xl px-4 py-3.5 text-base font-medium transition-colors',
          isActive
            ? 'bg-ink text-white'
            : 'bg-white border border-warm-grey text-ink hover:bg-lavender/35',
        )
      }
    >
      <span>{label}</span>
      {badge ? (
        <span className="rounded-full bg-lime px-2.5 py-0.5 text-[11px] font-bold text-ink">
          {badge}
        </span>
      ) : (
        <ArrowRight className="h-4 w-4 opacity-50" aria-hidden="true" />
      )}
    </NavLink>
  )
}
