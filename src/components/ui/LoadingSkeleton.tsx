import clsx from 'clsx'

export function MentorCardSkeleton({ density = 'comfortable' }: { density?: 'comfortable' | 'compact' }) {
  const isCompact = density === 'compact'
  return (
    <div className="bg-white border border-[#E5E5DE] rounded-[1.5rem] overflow-hidden flex flex-col">
      <div className={`p-3.5 bg-[#F8F7F2] ${isCompact ? 'h-[210px]' : 'h-[262px]'}`}>
        <div className="skeleton h-full w-full rounded-[1rem]" />
      </div>
      <div className={isCompact ? 'p-4 space-y-2.5' : 'p-5 space-y-3'}>
        <div className="flex items-center justify-between gap-2">
          <div className="skeleton h-5 w-3/5" />
          <div className="skeleton h-5 w-14 rounded-full" />
        </div>
        <div className="skeleton h-3.5 w-4/5" />
        {!isCompact && <div className="skeleton h-3.5 w-full" />}
        <div className="flex gap-1.5 pt-1">
          <div className="skeleton h-6 w-24 rounded-full" />
          <div className="skeleton h-6 w-20 rounded-full" />
        </div>
        <div className="skeleton h-3 w-1/2" />
        <div className="flex items-center justify-between pt-3 mt-1 border-t border-[#E5E5DE]">
          <div className="skeleton h-4 w-20" />
          <div className="skeleton h-8 w-24 rounded-full" />
        </div>
      </div>
    </div>
  )
}

export function TextSkeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={clsx('space-y-2', className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className="skeleton h-4"
          style={{ width: i === lines - 1 ? '70%' : '100%' }}
        />
      ))}
    </div>
  )
}

export function CalendarSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="skeleton h-6 w-32" />
        <div className="flex gap-2">
          <div className="skeleton h-8 w-8 rounded-full" />
          <div className="skeleton h-8 w-8 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 35 }).map((_, i) => (
          <div key={i} className="skeleton h-9 w-9 rounded-full mx-auto" />
        ))}
      </div>
    </div>
  )
}

export function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex gap-6 items-start">
        <div className="skeleton w-28 h-28 rounded-3xl shrink-0" />
        <div className="flex-1 space-y-3">
          <div className="skeleton h-8 w-56" />
          <div className="skeleton h-5 w-72" />
          <div className="flex gap-2">
            <div className="skeleton h-7 w-20 rounded-full" />
            <div className="skeleton h-7 w-28 rounded-full" />
          </div>
        </div>
      </div>
      <TextSkeleton lines={4} />
    </div>
  )
}
