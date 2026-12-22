export function resolvePath(dictionary: unknown, key: string): string | undefined {
  let value = dictionary
  for (const part of key.split('.')) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, part)) return
    value = (value as Record<string, unknown>)[part]
  }
  if (typeof value === 'string' && value.trim() && value !== key) return value
}

export function translate(locale: unknown, english: unknown, key: string, vars?: Record<string, string | number>) {
  const value = resolvePath(locale, key) ?? resolvePath(english, key) ?? 'Information unavailable'
  return value.replace(/\{\{(\w+)\}\}/g, (match, k) => String(vars?.[k] ?? match))
}
