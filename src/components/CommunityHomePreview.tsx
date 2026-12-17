/**
 * CommunityHomePreview
 * Shows 3 live community posts from Supabase on the Home page.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, Heart, ArrowRight, ArrowUpRight, Users, Plus } from 'lucide-react'
import { getCommunityPosts } from '@/lib/community'
import { useAuth } from '@/context/AuthContext'
import type { CommunityPost } from '@/pages/Community'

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

const AVATAR_TONES = [
  { background: 'var(--hm-charcoal)', color: 'var(--hm-white)' },
  { background: 'var(--hm-purple)', color: 'var(--hm-charcoal)' },
  { background: 'var(--hm-lemon)', color: 'var(--hm-charcoal)' },
]

function MiniAvatar({ name }: { name: string }) {
  const initial = name?.trim().charAt(0).toUpperCase() || '?'
  const tone = AVATAR_TONES[initial.charCodeAt(0) % AVATAR_TONES.length]
  return (
    <div className="hm-avatar" style={tone} aria-hidden="true">
      {initial}
    </div>
  )
}

function Post({ post }: { post: CommunityPost }) {
  return (
    <Link to={`/community/${post.id}`} className="hm-post group">
      <div className="flex items-center justify-between gap-3">
        <span className="hm-post-category">{post.category}</span>
        <span className="text-[0.65rem] uppercase tracking-[0.12em] text-[var(--hm-muted)]">
          {timeAgo(post.created_at)}
        </span>
      </div>

      <h3 className="hm-post-title">{post.title}</h3>
      <p className="hm-post-body">{post.body}</p>

      <div className="hm-post-foot">
        <MiniAvatar name={post.author_name} />
        <span className="min-w-0 flex-1 truncate font-medium text-[var(--hm-charcoal)]">
          {post.author_name}
        </span>
        <span className="flex items-center gap-1">
          <Heart className="h-3 w-3" />
          {post.likes_count}
        </span>
        <span className="flex items-center gap-1">
          <MessageCircle className="h-3 w-3" />
          {post.replyCount}
        </span>
        <ArrowUpRight className="hm-post-arrow h-4 w-4" aria-hidden="true" />
      </div>
    </Link>
  )
}

export default function CommunityHomePreview() {
  const { user } = useAuth()
  const [posts, setPosts] = useState<CommunityPost[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getCommunityPosts({ limit: 3, offset: 0 })
      .then(({ posts }) => {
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
      })
      .catch(() => {
        setPosts([])
      })
      .finally(() => setLoading(false))
  }, [])

  const safePosts = Array.isArray(posts) ? posts : []

  return (
    <section id="community" className="hm-community hm-band">
      <div className="hm-container">
        <div className="hm-section-head">
          <div>
            <p className="hm-eyebrow hm-kicker">06 / Community</p>
            <h2 className="hm-display hm-section-title mt-5">
              A place to ask.
              <br />
              <em className="hm-italic">A place to pass it on.</em>
            </h2>
            <p className="hm-body mt-4 max-w-lg">
              Ask questions. Share what you've learned. Help someone who's one
              step behind you.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center md:flex-col md:items-end">
            <Link to="/community" className="hm-btn hm-btn-ghost">
              Explore Community
              <ArrowRight className="h-4 w-4 hm-arrow" />
            </Link>
            {user && (
              <Link to="/community" className="hm-link">
                <Plus className="h-3.5 w-3.5" />
                Start a discussion
              </Link>
            )}
          </div>
        </div>

        <div aria-busy={loading}>
          {loading ? (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} aria-hidden="true">
                  <div className="hm-skeleton h-3 w-1/3" />
                  <div className="hm-skeleton mt-4 h-6 w-full" />
                  <div className="hm-skeleton mt-2 h-6 w-4/5" />
                  <div className="hm-skeleton mt-4 h-3 w-full" />
                  <div className="hm-skeleton mt-2 h-3 w-5/6" />
                </div>
              ))}
            </div>
          ) : safePosts.length === 0 ? (
            <div className="hm-state">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--hm-charcoal)] bg-[var(--hm-lemon)]">
                <Users className="h-6 w-6" />
              </div>
              <p className="hm-display hm-title-md">Every community starts with one question.</p>
              <p className="hm-body-sm mt-3">Be the first to start a conversation.</p>
              <Link to="/community" className="hm-btn hm-btn-primary mt-6">
                Go to Community
                <ArrowRight className="h-4 w-4 hm-arrow" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-6 lg:gap-8">
              {safePosts.map(post => (
                <Post key={post.id} post={post} />
              ))}
            </div>
          )}
        </div>

        {safePosts.length > 0 && (
          <div className="mt-10 flex justify-center">
            <Link to="/community" className="hm-link">
              See all discussions
              <ArrowRight className="h-4 w-4 hm-arrow" />
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}
