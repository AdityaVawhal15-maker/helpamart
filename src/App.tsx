import { setPageSeo } from '@/lib/seo'
import { pageMetadata } from '@/lib/publicPages'
import { clearGoogleDestination, googleDestination } from '@/lib/supabase'
import AccountSecurity, { Protected } from '@/pages/AccountSecurity'
import { lazyWithRetry } from '@/lib/chunkRecovery'
import { Suspense, useEffect, useState } from 'react'
import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { ToastProvider } from '@/components/ui/Toast'

// Lazy load all pages with guarded recovery for stale post-deploy chunk URLs
const Home = lazyWithRetry(() => import('@/pages/Home'))
const FindMentor = lazyWithRetry(() => import('@/pages/FindMentor'))
const MentorProfile = lazyWithRetry(() => import('@/pages/MentorProfile'))
const BecomeMentor = lazyWithRetry(() => import('@/pages/BecomeMentor'))
const OfferHelp = lazyWithRetry(() => import('@/pages/OfferHelp'))
const BookingFlow = lazyWithRetry(() => import('@/pages/BookingFlow'))
const BookingPaymentResult = lazyWithRetry(() => import('@/pages/BookingPaymentResult'))
const HowItWorks = lazyWithRetry(() => import('@/pages/HowItWorks'))
const Community = lazyWithRetry(() => import('@/pages/Community'))
const CommunityPost = lazyWithRetry(() => import('@/pages/CommunityPost'))
const Stories = lazyWithRetry(() => import('@/pages/Stories'))
const Pricing = lazyWithRetry(() => import('@/pages/Pricing'))
const Login = lazyWithRetry(() => import('@/pages/Login'))
const Signup = lazyWithRetry(() => import('@/pages/Signup'))
const Dashboard = lazyWithRetry(() => import('@/pages/dashboard/Dashboard'))
const DashboardBookings = lazyWithRetry(() => import('@/pages/dashboard/Bookings'))
const DashboardProfile = lazyWithRetry(() => import('@/pages/dashboard/Profile'))
const DashboardSettings = lazyWithRetry(() => import('@/pages/dashboard/Settings'))
const SavedMentorsPage = lazyWithRetry(() =>
  import('@/pages/dashboard/StudentWorkspacePages').then(m => ({ default: m.SavedMentorsPage })),
)
const StudentGoalsPage = lazyWithRetry(() =>
  import('@/pages/dashboard/StudentWorkspacePages').then(m => ({ default: m.StudentGoalsPage })),
)
const StudentReviewsPage = lazyWithRetry(() =>
  import('@/pages/dashboard/StudentWorkspacePages').then(m => ({ default: m.StudentReviewsPage })),
)
const StudentResourcesPage = lazyWithRetry(() =>
  import('@/pages/dashboard/StudentWorkspacePages').then(m => ({ default: m.StudentResourcesPage })),
)
const ExploreCategory = lazyWithRetry(() => import('@/pages/ExploreCategory'))
const MentorDashboard = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorDashboard'))
const MentorBookings = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorBookings'))
const MentorAvailability = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorAvailability'))
const MentorServices = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorServices'))
const MentorProfileEdit = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorProfileEdit'))
const MentorAnnouncements = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorAnnouncements'))
const MentorTestimonials = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorTestimonials'))
const MentorAnalytics = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorAnalytics'))
const MentorEarnings = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorEarnings'))
const MentorShare = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorShare'))
const MentorContentStudio = lazyWithRetry(() => import('@/pages/mentor-dashboard/MentorContentStudio'))
const MentorResources = lazyWithRetry(() =>
  import('@/pages/mentor-dashboard/MentorStudioSupport').then(m => ({ default: m.MentorResources })),
)
const MentorSettings = lazyWithRetry(() =>
  import('@/pages/mentor-dashboard/MentorStudioSupport').then(m => ({ default: m.MentorSettings })),
)
const MentorHelp = lazyWithRetry(() =>
  import('@/pages/mentor-dashboard/MentorStudioSupport').then(m => ({ default: m.MentorHelp })),
)
const MentorReview = lazyWithRetry(() => import('@/pages/admin/MentorReview'))
const AdminMeet = lazyWithRetry(() => import('@/pages/admin/AdminMeet'))
const AdminCareers = lazyWithRetry(() => import('@/pages/admin/AdminCareers'))
const CoursesLanding = lazyWithRetry(() => import('@/pages/courses/CoursesLanding'))
const AiCourseDetail = lazyWithRetry(() => import('@/pages/courses/AiCourseDetail'))
const AiCourseRegister = lazyWithRetry(() => import('@/pages/courses/AiCourseRegister'))
const DirectionFinder = lazyWithRetry(() => import('@/pages/DirectionFinder'))
const HumanLibrary = lazyWithRetry(() => import('@/pages/HumanLibrary'))
const MyGrowthSpace = lazyWithRetry(() => import('@/pages/MyGrowthSpace'))
const AdminCourses = lazyWithRetry(() => import('@/pages/admin/AdminCourses'))
const CareersLanding = lazyWithRetry(() => import('@/pages/careers/CareersLanding'))
const CareersJobs = lazyWithRetry(() => import('@/pages/careers/CareersJobs'))
const CareerJobDetail = lazyWithRetry(() => import('@/pages/careers/CareerJobDetail'))
const CareerApply = lazyWithRetry(() => import('@/pages/careers/CareerApply'))
const Udaan30 = lazyWithRetry(() => import('@/pages/Udaan30'))
const UdaanPaymentResult = lazyWithRetry(() => import('@/pages/UdaanPaymentResult'))
const About = lazyWithRetry(() => import('@/pages/About'))
const Contact = lazyWithRetry(() => import('@/pages/Contact'))
const HelpSupport = lazyWithRetry(() => import('@/pages/HelpSupport'))
const Terms = lazyWithRetry(() => import('@/pages/LegalPages').then(m => ({ default: m.Terms })))
const Privacy = lazyWithRetry(() => import('@/pages/LegalPages').then(m => ({ default: m.Privacy })))

// Pages that use a transparent navbar initially
const HERO_PAGES = ['/']

// Pages that should not show navbar/footer
const BARE_PAGES = ['/login', '/signup']

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-ivory">
      <div className="flex flex-col items-center gap-6">
        <img
          src="/brand/helpamart-monogram.svg"
          alt="Helpamart"
          width={44}
          height={43}
          className="h-11 w-auto"
          draggable={false}
          decoding="async"
        />
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-ink border-t-transparent animate-spin" />
          <span className="text-sm text-secondary font-medium tracking-wide">Loading…</span>
        </div>
      </div>
    </div>
  )
}

function DashboardEntry() {
  const [next] = useState(googleDestination)
  const { pathname, search, hash } = useLocation()
  useEffect(clearGoogleDestination, [])
  return next === '/dashboard' || next === pathname + search + hash ? <Dashboard /> : <Navigate replace to={next} />
}

function ScrollRestoration() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    const { url, ...metadata } = pageMetadata(pathname)
    setPageSeo({ ...metadata, canonicalUrl: url })
  }, [pathname])
  const isBare = BARE_PAGES.some(p => pathname.startsWith(p))
  const isHeroPage = HERO_PAGES.includes(pathname)

  return (
    <ToastProvider>
      <ScrollRestoration />
      {!isBare && <Navbar transparent={isHeroPage} />}
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/find-mentor" element={<FindMentor />} />
          <Route path="/mentor/:slug" element={<MentorProfile />} />
          <Route path="/mentor/:slug/book" element={<BookingFlow />} />
          <Route path="/booking-payment-result" element={<BookingPaymentResult />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/community" element={<Community />} />
          <Route path="/community/:id" element={<CommunityPost />} />
          <Route path="/stories" element={<Stories />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/courses" element={<CoursesLanding />} />
          <Route path="/courses/ai-development" element={<AiCourseDetail />} />
          <Route path="/courses/ai-development/register" element={<AiCourseRegister />} />
          <Route path="/direction-finder" element={<DirectionFinder />} />
          <Route path="/human-library" element={<HumanLibrary />} />
          <Route path="/my-growth" element={<Protected><MyGrowthSpace /></Protected>} />
          <Route path="/admin/courses" element={<Protected admin><AdminCourses /></Protected>} />
          <Route path="/become-a-mentor" element={<BecomeMentor />} />
          <Route path="/offer-help" element={<OfferHelp />} />
          <Route path="/login" element={<Login />} />
          <Route path="/recover" element={<AccountSecurity />} />
          <Route path="/password" element={<AccountSecurity />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/explore" element={<ExploreCategory />} />
          <Route path="/explore/:category" element={<ExploreCategory />} />
          <Route path="/dashboard" element={<Protected><DashboardEntry /></Protected>} />
          <Route path="/dashboard/bookings" element={<Protected><DashboardBookings /></Protected>} />
          <Route path="/dashboard/saved" element={<Protected><SavedMentorsPage /></Protected>} />
          <Route path="/dashboard/goals" element={<Protected><StudentGoalsPage /></Protected>} />
          <Route path="/dashboard/reviews" element={<Protected><StudentReviewsPage /></Protected>} />
          <Route path="/dashboard/resources" element={<Protected><StudentResourcesPage /></Protected>} />
          <Route path="/dashboard/profile" element={<Protected><DashboardProfile /></Protected>} />
          <Route path="/dashboard/settings" element={<Protected><DashboardSettings /></Protected>} />
          <Route path="/mentor-dashboard" element={<Protected><MentorDashboard /></Protected>} />
          <Route path="/mentor-dashboard/bookings" element={<Protected><MentorBookings /></Protected>} />
          <Route path="/mentor-dashboard/availability" element={<Protected><MentorAvailability /></Protected>} />
          <Route path="/mentor-dashboard/services" element={<Protected><MentorServices /></Protected>} />
          <Route path="/mentor-dashboard/profile" element={<Protected><MentorProfileEdit /></Protected>} />
          <Route path="/mentor-dashboard/announcements" element={<Protected><MentorAnnouncements /></Protected>} />
          <Route path="/mentor-dashboard/testimonials" element={<Protected><MentorTestimonials /></Protected>} />
          <Route path="/mentor-dashboard/analytics" element={<Protected><MentorAnalytics /></Protected>} />
          <Route path="/mentor-dashboard/earnings" element={<Protected><MentorEarnings /></Protected>} />
          <Route path="/mentor-dashboard/share" element={<Protected><MentorShare /></Protected>} />
          <Route path="/mentor-dashboard/content" element={<Protected><MentorContentStudio /></Protected>} />
          <Route path="/mentor-dashboard/resources" element={<Protected><MentorResources /></Protected>} />
          <Route path="/mentor-dashboard/settings" element={<Protected><MentorSettings /></Protected>} />
          <Route path="/mentor-dashboard/help" element={<Protected><MentorHelp /></Protected>} />
          <Route path="/admin/meet" element={<Protected admin><AdminMeet /></Protected>} />
          <Route path="/admin/careers" element={<Protected admin><AdminCareers /></Protected>} />
          <Route path="/admin" element={<Protected admin><MentorReview /></Protected>} />
          <Route path="/careers" element={<CareersLanding />} />
          <Route path="/careers/jobs" element={<CareersJobs />} />
          <Route path="/careers/jobs/:slug" element={<CareerJobDetail />} />
          <Route path="/careers/jobs/:slug/apply" element={<CareerApply />} />
          <Route path="/udaan-30" element={<Udaan30 />} />
          <Route path="/udaan-payment-result" element={<UdaanPaymentResult />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/help" element={<HelpSupport />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      {!isBare && <Footer />}
    </ToastProvider>
  )
}

function NotFound() {
  return (
    <main id="main-content" className="min-h-screen flex items-center justify-center bg-ivory px-6 py-24">
      <div className="text-center max-w-md mx-auto">
        <span className="inline-flex items-center rounded-full bg-lavender px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink mb-5">
          404
        </span>
        <h1 className="text-display-xl text-ink mb-4">
          This page doesn&apos;t exist.
        </h1>
        <p className="text-secondary mb-8">
          The page you&apos;re looking for has moved or doesn&apos;t exist.
        </p>
        <Link to="/" className="btn-ink">
          Return home
        </Link>
      </div>
    </main>
  )
}
