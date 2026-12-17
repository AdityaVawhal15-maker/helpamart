import { useCallback, useEffect, useState, type RefObject } from 'react'
import { useMotionValue, useReducedMotion, useSpring, type MotionValue } from 'framer-motion'

export interface HeroMotionState {
  pointerX: MotionValue<number>
  pointerY: MotionValue<number>
  reducedMotion: boolean
  isTouchDevice: boolean
  isMotionPaused: boolean
  userPaused: boolean
  togglePause: () => void
  handlePointerMove: (clientX: number, clientY: number) => void
  handlePointerLeave: () => void
}

/**
 * Coordinates visibility-aware playback, reduced-motion compliance, and
 * spring-damped pointer offsets across background & floating hero layers without re-renders.
 */
export function useHeroMotion(sectionRef: RefObject<HTMLElement | null>): HeroMotionState {
  const reducedMotion = Boolean(useReducedMotion())
  const [userPaused, setUserPaused] = useState(false)
  const [isTabVisible, setIsTabVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible',
  )
  const [isInViewport, setIsInViewport] = useState(true)
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(pointer: coarse)').matches
  })

  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const pointerX = useSpring(rawX, { stiffness: 95, damping: 24, mass: 0.8 })
  const pointerY = useSpring(rawY, { stiffness: 95, damping: 24, mass: 0.8 })

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(pointer: coarse)')
    const sync = () => {
      const coarse = mq.matches
      setIsTouchDevice(coarse)
      if (coarse) {
        rawX.set(0)
        rawY.set(0)
      }
    }
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [rawX, rawY])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const onVis = () => setIsTabVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]) setIsInViewport(entries[0].isIntersecting)
      },
      { rootMargin: '120px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [sectionRef])

  const isMotionPaused = reducedMotion || userPaused || !isTabVisible || !isInViewport

  useEffect(() => {
    if (isMotionPaused || isTouchDevice) {
      rawX.set(0)
      rawY.set(0)
    }
  }, [isMotionPaused, isTouchDevice, rawX, rawY])

  const handlePointerMove = useCallback(
    (clientX: number, clientY: number) => {
      if (isTouchDevice || isMotionPaused) return
      const el = sectionRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1))
      const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1))
      rawX.set(nx)
      rawY.set(ny)
    },
    [sectionRef, isTouchDevice, isMotionPaused, rawX, rawY],
  )

  const handlePointerLeave = useCallback(() => {
    rawX.set(0)
    rawY.set(0)
  }, [rawX, rawY])

  const togglePause = useCallback(() => {
    setUserPaused(prev => !prev)
  }, [])

  return {
    pointerX,
    pointerY,
    reducedMotion,
    isTouchDevice,
    isMotionPaused,
    userPaused,
    togglePause,
    handlePointerMove,
    handlePointerLeave,
  }
}
