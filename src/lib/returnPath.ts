export function returnPath(value: string | null) {
  if (!value?.startsWith('/') || /^\/[/\\]/.test(value) || /[\u0000-\u001f]/.test(value)) return '/dashboard'
  const path = new URL(value, 'https://app.invalid')
  if (path.origin !== 'https://app.invalid' || path.pathname.startsWith('//') ||
      /^\/(login|signup|api)(\/|$)/i.test(path.pathname)) return '/dashboard'
  return path.pathname + path.search + path.hash
}
