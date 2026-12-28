import clsx from 'clsx'

export function MentorCardSkeleton({
  density = 'comfortable',
  variant,
}: {
  density?: 'comfortable' | 'compact'
  variant?: 'home' | 'directory' | 'compact-row'
}) {
  const resolved = variant ?? (density === 'compact' ? 'compact-row' : 'directory')

  if (resolved === 'compact-row') {
    return (
      <div className="bg-white border border-[#E5E7E8] rounded-[1.125rem] p-3.5 sm:px-4.5 flex items-center gap-4">
        <div className="skeleton h-[84px] w-[84px] sm:h-[98px] sm:w-[98px] !rounded-[0.9rem] shrink-0" />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="skeleton h-4.5 w-44 max-w-[70%]" />
          <div className="skeleton h-3.5 w-64 max-w-[90%]" />
          <div className="skeleton h-3 w-40" />
        </div>
        <div className="hidden sm:flex flex-col items-end gap-2 shrink-0">
          <div className="skeleton h-4 w-16" />
          <div className="skeleton h-3.5 w-20" />
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white border border-[#E5E7E8] rounded-[1.25rem] overflow-hidden flex flex-col">
      <div
        className={`skeleton w-full !rounded-none ${
          resolved === 'home' ? 'aspect-[4/2.95]' : 'aspect-[4/2.75]'
        }`}
      />
      <div className="p-[17px] space-y-2.5">
        <div className="skeleton h-4.5 w-3/5" />
        <div className="skeleton h-3.5 w-4/5" />
        {resolved === 'directory' && (
          <div className="flex gap-1.5 pt-0.5">
            <div className="skeleton h-5 w-20 rounded-md" />
            <div className="skeleton h-5 w-16 rounded-md" />
          </div>
        )}
        <div className="skeleton h-3 w-2/5" />
        <div className="flex items-center justify-between pt-3 border-t border-[#E5E7E8]/60">
          <div className="skeleton h-4 w-16" />
          <div className="skeleton h-3.5 w-20" />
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-4 space-y-4">
        <div className="skeleton aspect-square w-full max-w-[340px] rounded-[1.375rem]" />
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-4 w-64" />
      </div>
      <div className="lg:col-span-8 space-y-5">
        <div className="skeleton h-7 w-4/5" />
        <TextSkeleton lines={3} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-4">
          <div className="skeleton h-36 rounded-2xl" />
          <div className="skeleton h-36 rounded-2xl" />
        </div>
      </div>
    </div>
  )
}
