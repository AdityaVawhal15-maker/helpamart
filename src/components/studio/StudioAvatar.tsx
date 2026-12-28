import { useState } from 'react'

export interface StudioAvatarProps {
  src?: string | null
  name: string
  className?: string
  textClassName?: string
}

export function StudioAvatar({
  src,
  name,
  className = 'h-10 w-10 rounded-xl',
  textClassName = 'text-xs font-bold',
}: StudioAvatarProps) {
  const [broken, setBroken] = useState(false)
  const initials = (name || 'HM')
    .trim()
    .split(/\s+/)
    .map(part => part[0] || '')
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'HM'

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br from-[#E7EFFC] to-[#E0F4EC] text-[#172B4D] flex items-center justify-center border border-[#DCE1EC] select-none ${className}`}
    >
      {src && !broken ? (
        <img
          src={src}
          alt={name}
          onError={() => setBroken(true)}
          className="h-full w-full object-cover object-center"
        />
      ) : (
        <span className={`font-display leading-none ${textClassName}`}>{initials}</span>
      )}
    </div>
  )
}
