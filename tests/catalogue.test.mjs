import assert from 'node:assert/strict'
import test from 'node:test'
import { readdirSync, readFileSync } from 'node:fs'
import { UI_SUPPORTED_LANGUAGES } from '../src/i18n/catalogue.ts'
import en from '../src/i18n/translations/en.ts'
import { translate, resolvePath } from '../src/i18n/resolve.ts'

const keys = Object.entries(en).flatMap(([group, value]) => Object.keys(value).map(name => group + '.' + name))
const used = new Set()
for (const file of readdirSync('src', { recursive: true }).filter(name => name.endsWith('.tsx'))) {
  const source = readFileSync('src/' + file, 'utf8')
  for (const [, key] of source.matchAll(/\bt\(['"]([\w.]+)['"]/g)) used.add(key)
}

test('every UI translation call has canonical copy', () => {
  assert.ok(used.size > 20)
  assert.deepEqual([...used].filter(key => !resolvePath(en, key)), [])
  assert.equal(translate({ booking: { confirmTitle: ' ' } }, en, 'booking.confirmTitle'), 'Confirm your session')
  assert.equal(translate({}, en, 'booking.unknown'), 'Information unavailable')
  assert.equal(translate({}, { count: '{{n}} sessions' }, 'count', { n: 0 }), '0 sessions')
})

for (const { code } of UI_SUPPORTED_LANGUAGES) {
  test('all interface keys resolve in ' + code, async t => {
    const locale = (await import('../src/i18n/translations/' + code + '.ts')).default
    const missing = keys.filter(key => !resolvePath(locale, key))
    t.diagnostic(code + ' uses English for ' + missing.length + '/' + keys.length + ' keys')
    if (process.env.REPORT_LOCALES) t.diagnostic(missing.join(', '))
    for (const key of keys) {
      const text = translate(locale, en, key)
      assert.ok(text && text !== key && text !== 'Information unavailable', key)
      if (missing.includes(key)) assert.equal(text, resolvePath(en, key))
    }
    for (const key of ['booking.confirmTitle', 'booking.confirmSub']) assert.ok(resolvePath(locale, key))
  })
}
