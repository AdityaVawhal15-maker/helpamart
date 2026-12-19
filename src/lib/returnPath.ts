export function returnPath(value: string | null) {
  if (!value?.startsWith('/') || /^\/[/\\]/.test(value) || Array.from(value).some(c=>c.charCodeAt(0)<32)) return '/dashboard'
  const path = new URL(value, 'https://app.invalid')
  if (path.origin !== 'https://app.invalid' || path.pathname.startsWith('//') ||
      /^\/(login|signup|api)(\/|$)/i.test(path.pathname)) return '/dashboard'
  return path.pathname + path.search + path.hash
}
