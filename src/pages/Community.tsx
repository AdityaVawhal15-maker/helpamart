import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence, useInView } from 'framer-motion'
import {
  MessageCircle, Plus, Heart, Search, X, ArrowRight,
  Loader2, Send, ChevronRight, Users, TrendingUp
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { Modal } from '@/components/ui/Modal'
import {
  getCommunityPosts,
  createCommunityPost,
  toggleCommunityLike,
  getCommunityStats,
} from '@/lib/community'

const ease = [0.16, 1, 0.3, 1] as const

export type CommunityPost = {
  id: string
  title: string
  body: string
  created_at: string
  author_name: string
  author_id: string
  replyCount: number
  likes_count: number
  likedByMe: boolean
  category: string
}

const CATEGORIES = ['All', 'Career', 'College', 'Tech', 'Life', 'Startups', 'Q&A', 'Internships', 'Projects']

const CAT_COLORS: Record<string, string> = {
  Career: 'bg-lavender text-ink',
  College: 'bg-ink/8 text-ink',
  Tech: 'bg-lime/65 text-ink',
  Life: 'bg-coral/25 text-ink',
  Startups: 'bg-lavender/70 text-ink',
  'Q&A': 'bg-ink text-white',
  Internships: 'bg-lime text-ink',
  Projects: 'bg-warm-grey text-ink',
  General: 'bg-warm-grey text-secondary',
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  return `${d}d ago`
}

function CategoryBadge({ category }: { category: string }) {
  const cls = CAT_COLORS[category] || CAT_COLORS.General
  return (
    <span className={`inline-flex items-center text-[0.625rem] font-bold tracking-[0.14em] uppercase px-2.5 py-1 rounded-full ${cls}`}>
      {category}
    </span>
  )
}

/* ─── Avatar ─── */
function Avatar({ name, size = 8 }: { name: string; size?: number }) {
  const colors = ['#151515', '#4A3B8C', '#C4492D', '#262626', '#5E5B56']
  const idx = name.charCodeAt(0) % colors.length
  return (
    <div
      className={`w-${size} h-${size} rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0`}
      style={{ backgroundColor: colors[idx] }}
      aria-hidden="true"
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  )
}

/* ─── Post Card ─── */
export function PostCard({ post, onLike }: { post: CommunityPost; onLike?: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 16 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, ease }}
      whileHover={{ y: -3, transition: { duration: 0.25 } }}
      className="group bg-white rounded-3xl border border-warm-grey hover:border-ink/30 hover:shadow-[var(--shadow-card-hover)] transition-all duration-300"
    >
      <Link to={`/community/${post.id}`} className="block p-5 pb-4">
        {/* Top row */}
        <div className="flex items-center gap-2 mb-3">
          <CategoryBadge category={post.category} />
          <span className="text-[0.6875rem] text-secondary ml-auto shrink-0">{timeAgo(post.created_at)}</span>
        </div>

        {/* Title */}
        <h3 className="font-semibold text-ink text-base leading-snug group-hover:text-lavender-deep transition-colors mb-1.5 line-clamp-2">
          {post.title}
        </h3>

        {/* Body preview */}
        <p className="text-sm text-secondary leading-relaxed line-clamp-2 mb-4">{post.body}</p>

        {/* Author row */}
        <div className="flex items-center gap-2.5">
          <Avatar name={post.author_name} size={7} />
          <span className="text-sm font-medium text-ink">{post.author_name}</span>
        </div>
      </Link>

      {/* Footer */}
      <div className="flex items-center gap-1 px-5 py-3 border-t border-warm-grey">
        <button
          onClick={(e) => { e.preventDefault(); onLike?.(post.id) }}
          className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-full transition-all cursor-pointer ${
            post.likedByMe
              ? 'text-coral-deep bg-coral/15'
              : 'text-secondary hover:text-coral-deep hover:bg-coral/10'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${post.likedByMe ? 'fill-coral-deep text-coral-deep' : ''}`} />
          {post.likes_count}
        </button>
        <Link
          to={`/community/${post.id}`}
          className="flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-ink px-2.5 py-1.5 rounded-full hover:bg-ivory transition-all"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          {post.replyCount} {post.replyCount === 1 ? 'reply' : 'replies'}
        </Link>
        <Link
          to={`/community/${post.id}`}
          className="ml-auto flex items-center gap-1 text-xs text-lavender-deep font-semibold opacity-0 group-hover:opacity-100 transition-opacity"
        >
          Open <ChevronRight className="h-3 w-3" />
        </Link>
      </div>
    </motion.div>
  )
}

/* ─── Create Post Modal ─── */
function CreatePostModal({
  open, onClose, onCreated
}: {
  open: boolean
  onClose: () => void
  onCreated: (post: CommunityPost) => void
}) {
  const { toast } = useToast()
  const [category, setCategory] = useState('Career')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [posting, setPosting] = useState(false)

  async function submit() {
    if (!title.trim() || !body.trim()) {
      toast('Please fill in both the title and details.', 'error')
      return
    }
    setPosting(true)
    try {
      const post = await createCommunityPost({ category, title: title.trim(), body: body.trim() })
      onCreated({
        id: post.id,
        title: post.title,
        body: post.body,
        category: post.category,
        author_id: post.author_id,
        author_name: post.author_name,
        created_at: post.created_at,
        likes_count: 0,
        likedByMe: false,
        replyCount: 0,
      })
      setTitle(''); setBody(''); setCategory('Career')
      onClose()
      toast('Posted to community!', 'success')
    } catch (e: unknown) {
      toast((e as Error).message || 'Could not post.', 'error')
    } finally {
      setPosting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} maxWidth="lg">
      <div className="space-y-5">
        {/* Header */}
        <div>
          <p className="text-[0.6875rem] font-bold tracking-[0.18em] text-lavender-deep uppercase mb-1">New Discussion</p>
          <h2 className="text-display-md font-display text-ink">Start a conversation</h2>
          <p className="text-secondary text-sm mt-1">Ask a question, share an experience, or start a discussion.</p>
        </div>

        {/* Category */}
        <div>
          <span className="field-label">Category</span>
          <div className="flex flex-wrap gap-2 mt-2">
            {CATEGORIES.filter(c => c !== 'All').map(c => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  category === c
                    ? 'bg-ink text-white border-ink'
                    : 'bg-white text-secondary border-warm-grey hover:border-ink/30 hover:text-ink'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Title */}
        <div>
          <label htmlFor="post-title" className="field-label">Your question or topic</label>
          <input
            id="post-title"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. How should I prepare for my first AI internship?"
            className="field-input"
            maxLength={200}
          />
          <p className="text-[0.6875rem] text-grey mt-1 text-right">{title.length}/200</p>
        </div>

        {/* Body */}
        <div>
          <label htmlFor="post-body" className="field-label">Details</label>
          <textarea
            id="post-body"
            value={body}
            onChange={e => setBody(e.target.value)}
            placeholder="Share your question, experience or idea in more detail…"
            className="field-input field-textarea"
            rows={5}
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          <button
            onClick={submit}
            disabled={posting || !title.trim() || !body.trim()}
            className="flex items-center gap-2 px-6 py-3 bg-navy text-white rounded-xl font-semibold text-sm disabled:opacity-50 hover:bg-navy-mid transition-all"
          >
            {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {posting ? 'Posting…' : 'Post to Community'}
          </button>
          <button
            onClick={onClose}
            className="px-5 py-3 border border-grey-soft rounded-xl text-sm text-grey hover:text-navy transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  )
}

/* ─── Community Stats ─── */
function CommunityStats() {
  const [stats, setStats] = useState<{ postCount: number; replyCount: number; userCount: number } | null>(null)
  useEffect(() => {
    getCommunityStats()
      .then(setStats).catch(() => {})
  }, [])

  const items = [
    { value: stats ? `${stats.userCount}+` : '—', label: 'People learning' },
    { value: stats ? `${stats.postCount}+` : '—', label: 'Conversations' },
    { value: stats ? `${stats.replyCount}+` : '—', label: 'Replies shared' },
  ]

  return (
    <div className="grid grid-cols-3 gap-4">
      {items.map(({ value, label }) => (
        <div key={label} className="text-center">
          <p className="text-2xl font-display text-navy font-bold">{value}</p>
          <p className="text-xs text-grey mt-0.5">{label}</p>
        </div>
      ))}
    </div>
  )
}

/* ─── Topics ─── */
const TOPICS = [
  'AI internships', 'Building projects', 'First job', 'College life',
  'Starting a startup', 'Learning to code', 'Interview prep', 'Career switch',
]

/* ─── MAIN COMMUNITY PAGE ─── */
export default function Community() {
  const { user } = useAuth()
  const [posts, setPosts] = useState<CommunityPost[]>([])
  const [loading, setLoading] = useState(true)
  const [activeCategory, setActiveCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [compose, setCompose] = useState(false)

  const fetchPosts = useCallback(async (cat: string, q: string) => {
    setLoading(true)
    try {
      const { posts } = await getCommunityPosts({
        category: cat === 'All' ? undefined : cat,
        search: q || undefined,
        limit: 20,
        offset: 0,
      })
      setPosts(posts.map(p => ({
        id: p.id,
        title: p.title,
        body: p.body,
        category: p.category,
        author_id: p.author_id,
        author_name: p.author_name,
        created_at: p.created_at,
        likes_count: p.likes_count,
        likedByMe: p.likedByMe,
        replyCount: p.replyCount,
      })))
    } catch {
      setPosts([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchPosts(activeCategory, search) }, [fetchPosts, activeCategory, search])

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearch(searchInput.trim())
    setActiveCategory('All')
  }

  function clearSearch() {
    setSearch('')
    setSearchInput('')
  }

  async function handleLike(postId: string) {
    if (!user) return
    try {
      const liked = await toggleCommunityLike(postId)
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, likedByMe: liked, likes_count: p.likes_count + (liked ? 1 : -1) } : p))
    } catch { /* silent */ }
  }

  function onPostCreated(post: CommunityPost) {
    setPosts(prev => [post, ...prev])
  }

  return (
    <main id="main-content" className="min-h-screen bg-ivory">
      {/* ── Hero ── */}
      <div className="bg-white border-b border-warm-grey py-8 overflow-hidden relative">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease }}
              className="lg:col-span-6 py-8 lg:py-12"
            >
              <span className="inline-flex items-center gap-2 rounded-full bg-lavender px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink mb-5">
                Community Circles
              </span>
              <h1 className="text-editorial-lg font-display text-ink mb-4">
                You&apos;re not figuring it{' '}
                <span className="italic-serif font-normal text-lavender-deep">
                  out alone.
                </span>
              </h1>
              <p className="text-secondary text-lg leading-relaxed mb-7 max-w-lg">
                Ask open questions, share lessons from real decisions, and trade honest perspective
                across careers, engineering, design, and exams.
              </p>

              {/* Stats */}
              <div className="bg-ivory border border-warm-grey rounded-2xl p-5 mb-7 max-w-md">
                <CommunityStats />
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap gap-3">
                {user ? (
                  <button
                    onClick={() => setCompose(true)}
                    className="btn-ink text-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Start a Discussion
                  </button>
                ) : (
                  <Link
                    to="/login?next=/community"
                    className="btn-ink text-sm"
                  >
                    Sign in to participate
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
                <a
                  href="#feed"
                  className="btn-outline text-sm"
                >
                  Browse Discussions
                </a>
              </div>
            </motion.div>

            {/* Right — authentic collaborative discussion photography */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease, delay: 0.15 }}
              className="lg:col-span-6"
            >
              <div className="aspect-[16/10] rounded-3xl overflow-hidden border border-warm-grey shadow-[var(--shadow-card)] bg-warm-grey">
                <img
                  src="/home-how-03.jpg"
                  alt="Community members exchanging notes and perspectives together"
                  className="w-full h-full object-cover object-center"
                  loading="eager"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* ── Topics strip ── */}
      <div className="border-b border-warm-grey bg-ivory py-4 overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-secondary shrink-0">
              People are talking about
            </span>
            {TOPICS.map(t => (
              <button
                key={t}
                onClick={() => { setSearchInput(t); setSearch(t); setActiveCategory('All') }}
                className="pill text-xs !min-h-[34px] !py-1"
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Feed ── */}
      <div id="feed" className="max-w-7xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8">

          {/* Main feed column */}
          <div>
            {/* Search + category bar */}
            <div className="mb-6 space-y-4">
              {/* Search */}
              <form onSubmit={handleSearch} className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-grey pointer-events-none" />
                <input
                  value={searchInput}
                  onChange={e => setSearchInput(e.target.value)}
                  placeholder="Search discussions…"
                  className="field-input pl-10 pr-10"
                />
                {searchInput && (
                  <button type="button" onClick={clearSearch} className="absolute right-3 top-1/2 -translate-y-1/2 text-grey hover:text-navy">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </form>

              {/* Category filters */}
              <div className="flex gap-2 flex-wrap">
                {CATEGORIES.map(c => (
                  <button
                    key={c}
                    onClick={() => { setActiveCategory(c); setSearch(''); setSearchInput('') }}
                    className={`pill text-xs ${activeCategory === c && !search ? 'pill-active' : ''}`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              {/* Active search indicator */}
              {search && (
                <div className="flex items-center gap-2 text-sm text-grey">
                  <TrendingUp className="h-4 w-4 text-gold" />
                  Showing results for "<span className="font-medium text-navy">{search}</span>"
                  <button onClick={clearSearch} className="text-gold hover:underline text-xs ml-1">Clear</button>
                </div>
              )}
            </div>

            {/* Posts */}
            {loading ? (
              <div className="space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="skeleton rounded-2xl h-36" />
                ))}
              </div>
            ) : posts.length === 0 ? (
              <EmptyState onCompose={user ? () => setCompose(true) : undefined} search={search} />
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeCategory + search}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-4"
                >
                  {posts.map(post => (
                    <PostCard key={post.id} post={post} onLike={handleLike} />
                  ))}
                </motion.div>
              </AnimatePresence>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-5">
            {/* QOTW */}
            <div className="bg-ink text-white rounded-3xl p-6 relative overflow-hidden">
              <p className="text-[0.6875rem] font-bold tracking-[0.18em] text-lime uppercase mb-3 relative z-10">
                Question of the Week
              </p>
              <blockquote className="italic-serif text-white text-xl leading-snug relative z-10">
                &ldquo;If you could ask someone 5 years ahead of you ONE question, what would it be?&rdquo;
              </blockquote>
              <div className="mt-5 pt-4 border-t border-white/15 relative z-10">
                {user ? (
                  <button
                    onClick={() => { setCompose(true) }}
                    className="text-lime text-sm font-semibold hover:underline transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    Share your answer <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <Link to="/login?next=/community" className="text-lime text-sm font-semibold hover:underline transition-colors flex items-center gap-1">
                    Sign in to answer <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>

            {/* Topics list */}
            <div className="bg-white rounded-3xl border border-warm-grey p-5">
              <p className="text-xs font-bold tracking-[0.15em] text-secondary uppercase mb-4">Browse Topics</p>
              <div className="space-y-1">
                {TOPICS.map(t => (
                  <button
                    key={t}
                    onClick={() => { setSearchInput(t); setSearch(t); setActiveCategory('All') }}
                    className="w-full text-left text-sm text-ink/80 py-2 px-3 rounded-xl hover:bg-ivory hover:text-ink transition-all flex items-center justify-between group cursor-pointer"
                  >
                    {t}
                    <ChevronRight className="h-3.5 w-3.5 text-secondary opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}
              </div>
            </div>

            {/* Mentor CTA */}
            <div className="bg-lavender border border-lavender-deep/15 rounded-3xl p-6">
              <p className="text-xs font-bold tracking-[0.15em] text-lavender-deep uppercase mb-2">Need direct help?</p>
              <p className="text-sm text-ink/85 leading-relaxed mb-5">
                Sometimes a 1:1 session with a mentor answers what a thread cannot.
              </p>
              <Link
                to="/find-mentor"
                className="btn-ink w-full text-sm"
              >
                Find a Mentor
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Create Post Modal */}
      <CreatePostModal open={compose} onClose={() => setCompose(false)} onCreated={onPostCreated} />
    </main>
  )
}

/* ─── Empty State ─── */
function EmptyState({ onCompose, search }: { onCompose?: () => void; search: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease }}
      className="text-center py-20 border border-warm-grey rounded-3xl bg-white"
    >
      <div className="w-16 h-16 rounded-2xl bg-lavender flex items-center justify-center mx-auto mb-5 text-ink">
        <Users className="h-7 w-7" />
      </div>
      {search ? (
        <>
          <h3 className="text-display-md font-display text-ink mb-2">No results for &ldquo;{search}&rdquo;</h3>
          <p className="text-secondary mb-6 max-w-sm mx-auto text-sm">Try a different search term, or start a new discussion about this topic.</p>
        </>
      ) : (
        <>
          <h3 className="text-display-md font-display text-ink mb-2">Every community starts with one question.</h3>
          <p className="text-secondary mb-6 max-w-sm mx-auto text-sm">Be the first person to start a conversation in this category.</p>
        </>
      )}
      {onCompose && (
        <button
          onClick={onCompose}
          className="btn-ink text-sm"
        >
          <Plus className="h-4 w-4" />
          Start a Discussion
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </button>
      )}
    </motion.div>
  )
}
