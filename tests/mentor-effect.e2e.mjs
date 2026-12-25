// Automated browser regression test & visual verification for "The Mentor Effect".
// Starts an ephemeral Vite dev server with the built-in local fixture config (no secrets),
// verifies scroll-scrubbed GSAP transforms, reversibility, section height, viewports,
// reduced-motion behavior, goal switching, and records a continuous scroll video.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const repoDir = process.cwd()
const outDir = resolve(process.env.MENTOR_EFFECT_OUT_DIR || join(repoDir, '.tmp-mentor-effect-qa'))
const recordVideo = process.env.MENTOR_EFFECT_VIDEO === 'true'
const baseOverride = process.env.MENTOR_EFFECT_BASE_URL || ''
mkdirSync(outDir, { recursive: true })

const chromePath =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

let viteProc = null
let baseUrl = baseOverride

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // retry
    }
    await new Promise(r => setTimeout(r, 250))
  }
  throw new Error(`Dev server did not start at ${url}`)
}

if (!baseUrl) {
  const port = 5247
  baseUrl = `http://127.0.0.1:${port}`
  viteProc = spawn(
    'npx',
    ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    {
      cwd: repoDir,
      stdio: 'pipe',
      env: {
        ...process.env,
        VITE_SUPABASE_URL: 'http://127.0.0.1:5198',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'local-fixture',
      },
    },
  )
  await waitForServer(baseUrl)
}

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
})

const summary = {
  baseUrl,
  viewports: {},
  scrollCheck: {},
  reducedMotion: {},
  errors: [],
}

async function waitPaint(page, ms = 650) {
  await page.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  await page.waitForTimeout(ms)
}

async function getGeometry(page) {
  return page.evaluate(() => {
    const sec = document.querySelector('#mentor-effect')
    const track = sec?.querySelector('.me-track')
    const sticky = sec?.querySelector('.me-sticky')
    const stage = sec?.querySelector('.me-stage')
    const findMentor = Array.from(document.querySelectorAll('section')).find(s =>
      /Find someone who's already walked the path/i.test(s.textContent || ''),
    )
    const secRect = sec.getBoundingClientRect()
    const trackRect = track.getBoundingClientRect()
    const stickyRect = sticky.getBoundingClientRect()
    const stageRect = stage.getBoundingClientRect()
    const fmRect = findMentor?.getBoundingClientRect()
    const heading = sec.querySelector('#mentor-effect-heading')
    const serif = sec.querySelector('.me-heading-serif')
    return {
      innerHeight: window.innerHeight,
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      sectionHeight: Math.round(secRect.height),
      sectionTopDoc: Math.round(secRect.top + window.scrollY),
      trackHeight: Math.round(trackRect.height),
      trackSvhRatio: Number((trackRect.height / window.innerHeight).toFixed(2)),
      stickyHeight: Math.round(stickyRect.height),
      stickySvhRatio: Number((stickyRect.height / window.innerHeight).toFixed(2)),
      stageHeight: Math.round(stageRect.height),
      distanceToFindMentorPx: fmRect ? Math.round(fmRect.top - secRect.top) : null,
      headingFontSize: heading ? getComputedStyle(heading).fontSize : null,
      serifFontSize: serif ? getComputedStyle(serif).fontSize : null,
      serifColor: serif ? getComputedStyle(serif).color : null,
    }
  })
}

async function getTransforms(page) {
  return page.evaluate(() => {
    const out = {}
    for (const key of ['resume', 'question', 'portfolio', 'feedback', 'plan', 'bookmark']) {
      const el = document.querySelector(`[data-me-layer="${key}"]`)
      if (el) {
        const cs = getComputedStyle(el)
        out[key] = { transform: cs.transform, opacity: Number(Number(cs.opacity).toFixed(3)) }
      }
    }
    const strokes = {}
    for (const key of [
      'question-underline',
      'resume-highlight',
      'feedback-arrow',
      'plan-check',
    ]) {
      const el = document.querySelector(`[data-me-draw="${key}"]`)
      if (el) {
        strokes[key] = Number(parseFloat(getComputedStyle(el).strokeDashoffset || '0').toFixed(1))
      }
    }
    return { layers: out, strokes }
  })
}

try {
  // 1. DESKTOP 1440×900 — Scroll-scrubbed timeline, reversibility, goal switch, example dialog, & optional video
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'no-preference',
  })
  const page = await desktopCtx.newPage()
  page.on('pageerror', err => summary.errors.push(`pageerror: ${err.message}`))
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const t = msg.text()
      if (!t.includes('127.0.0.1:5198') && !t.includes('favicon')) {
        summary.errors.push(`console.error: ${t}`)
      }
    }
  })

  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 25000 })
  await page.evaluate(() => document.fonts?.ready)
  await waitPaint(page, 900)

  const geom1440 = await getGeometry(page)
  summary.viewports['1440x900'] = geom1440

  // Verify compact desktop section height (125–155svh)
  assert.ok(
    geom1440.trackSvhRatio >= 1.2 && geom1440.trackSvhRatio <= 1.58,
    `Expected desktop track height ~1.25–1.55svh, got ${geom1440.trackSvhRatio}svh`,
  )
  assert.equal(geom1440.overflow, false, 'Desktop 1440 overflow detected')

  const startY = Math.max(0, geom1440.sectionTopDoc - 72)
  const travel = Math.max(200, geom1440.trackHeight - geom1440.stickyHeight)
  summary.scrollCheck = { startY, travel, states: {} }

  for (const pct of [0, 0.25, 0.5, 0.75, 1]) {
    const y = Math.round(startY + travel * pct)
    await page.evaluate(scrollY => window.scrollTo({ top: scrollY, behavior: 'instant' }), y)
    await waitPaint(page, 700)
    const snap = await getTransforms(page)
    summary.scrollCheck.states[String(Math.round(pct * 100))] = snap
    await page.screenshot({
      path: join(outDir, `mentor-effect-1440-${Math.round(pct * 100)}.png`),
      fullPage: false,
    })
  }

  // Assert computed transforms genuinely change across scroll progress
  const s0 = summary.scrollCheck.states['0']
  const s50 = summary.scrollCheck.states['50']
  const s100 = summary.scrollCheck.states['100']
  assert.notEqual(s0.layers.resume.transform, s50.layers.resume.transform, 'Resume must move between 0% and 50%')
  assert.notEqual(s50.layers.plan.transform, s100.layers.plan.transform, 'Plan must move between 50% and 100%')
  assert.notEqual(s0.layers.bookmark.transform, s100.layers.bookmark.transform, 'Bookmark must slide in')
  assert.ok(s0.layers.bookmark.opacity < s100.layers.bookmark.opacity, 'Bookmark opacity must rise')
  assert.ok(s0.strokes['feedback-arrow'] > s100.strokes['feedback-arrow'], 'Feedback arrow SVG must draw progressively')
  assert.ok(s0.strokes['plan-check'] > s100.strokes['plan-check'], 'Plan checkmark SVG must draw progressively')

  // Assert reverse scrolling restores earlier position
  await page.evaluate(scrollY => window.scrollTo({ top: scrollY, behavior: 'instant' }), startY)
  await waitPaint(page, 850)
  const revSnap = await getTransforms(page)
  summary.scrollCheck.reverseToZero = revSnap
  assert.ok(revSnap.layers.bookmark.opacity < 0.25, 'Bookmark must reverse back out on scroll up')
  assert.ok(
    revSnap.strokes['plan-check'] > s100.strokes['plan-check'],
    'Plan checkmark must erase back on reverse scroll',
  )

  // Continuous smooth video walk encoded via system ffmpeg (MP4 H.264)
  if (recordVideo) {
    const framesDir = join(outDir, '_frames_tmp')
    rmSync(framesDir, { recursive: true, force: true })
    mkdirSync(framesDir, { recursive: true })
    let frameIdx = 0
    const snapFrame = async (hold = 1) => {
      await waitPaint(page, 65)
      const buf = await page.screenshot({ type: 'jpeg', quality: 88, fullPage: false })
      const { writeFileSync } = await import('node:fs')
      for (let h = 0; h < hold; h++) {
        writeFileSync(join(framesDir, `frame-${String(frameIdx++).padStart(4, '0')}.jpg`), buf)
      }
    }

    const scrollSteps = 22
    // Start pause
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), startY)
    await snapFrame(4)
    // Forward scroll 0% -> 100%
    for (let i = 1; i <= scrollSteps; i++) {
      await page.evaluate(
        y => window.scrollTo({ top: y, behavior: 'instant' }),
        Math.round(startY + (travel * i) / scrollSteps),
      )
      await snapFrame(i === scrollSteps ? 6 : 1)
    }
    // Reverse scroll 100% -> 0%
    for (let i = scrollSteps - 1; i >= 0; i--) {
      await page.evaluate(
        y => window.scrollTo({ top: y, behavior: 'instant' }),
        Math.round(startY + (travel * i) / scrollSteps),
      )
      await snapFrame(i === 0 ? 4 : 1)
    }
    // Scroll back to 100% and switch goals
    const me = page.locator('#mentor-effect')
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(startY + travel))
    await snapFrame(5)
    await me.getByRole('tab', { name: 'Career switch', exact: true }).click()
    await waitPaint(page, 380)
    await snapFrame(6)
    await me.getByRole('tab', { name: 'Learn AI', exact: true }).click()
    await waitPaint(page, 380)
    await snapFrame(6)
    // Open sample plan modal briefly
    await me.getByRole('button', { name: 'See an example' }).click()
    await waitPaint(page, 280)
    await snapFrame(8)
    await page.keyboard.press('Escape')
    await waitPaint(page, 220)
    await snapFrame(4)
    // Switch back to Internship and transition smoothly into Find a Mentor
    await me.getByRole('tab', { name: 'Internship', exact: true }).click()
    await waitPaint(page, 300)
    for (let i = 1; i <= 10; i++) {
      await page.evaluate(
        y => window.scrollTo({ top: y, behavior: 'instant' }),
        Math.round(startY + travel + i * 75),
      )
      await snapFrame(i === 10 ? 7 : 1)
    }

    const outMp4 = join(outDir, 'mentor-effect-scroll-demo.mp4')
    const ff = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        '10',
        '-i',
        join(framesDir, 'frame-%04d.jpg'),
        '-vf',
        'scale=1280:-2',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        outMp4,
      ],
      { encoding: 'utf8' },
    )
    if (ff.status !== 0) {
      summary.errors.push(`ffmpeg error: ${ff.stderr?.slice(0, 300)}`)
    }
    rmSync(framesDir, { recursive: true, force: true })
  }

  // Test goal switch screenshot (Learn AI at 100% progress, preserving scroll!)
  const meSection = page.locator('#mentor-effect')
  await page.evaluate(
    y => window.scrollTo({ top: y, behavior: 'instant' }),
    Math.round(startY + travel),
  )
  await waitPaint(page, 600)
  await meSection.getByRole('tab', { name: 'Learn AI', exact: true }).click()
  await waitPaint(page, 450)
  const aiText = await meSection.innerText()
  assert.match(aiText, /Where should I begin with AI\?/i)
  assert.match(aiText, /Choose one small project/i)
  await page.screenshot({ path: join(outDir, 'mentor-effect-1440-learn-ai.png'), fullPage: false })

  // Verify "See an example" dialog opens cleanly without scrolling
  const yBeforeModal = await page.evaluate(() => window.scrollY)
  await meSection.getByRole('button', { name: 'See an example' }).click()
  await waitPaint(page, 250)
  assert.equal(await page.getByRole('dialog').isVisible(), true)
  await page.screenshot({ path: join(outDir, 'mentor-effect-1440-example-dialog.png'), fullPage: false })
  await page.keyboard.press('Escape')
  await waitPaint(page, 200)
  const yAfterModal = await page.evaluate(() => window.scrollY)
  assert.ok(Math.abs(yAfterModal - yBeforeModal) <= 2, 'Opening sample dialog must not force scroll')

  await desktopCtx.close()

  // 2. Additional required viewports
  const extras = [
    { width: 1280, height: 800, tag: '1280x800', shot: true },
    { width: 1920, height: 1080, tag: '1920x1080', shot: true },
    { width: 768, height: 1024, tag: '768x1024', shot: true },
    { width: 390, height: 844, tag: '390x844', shot: true },
    { width: 360, height: 800, tag: '360x800', shot: true },
    { width: 320, height: 700, tag: '320x700', shot: false },
  ]
  for (const vp of extras) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      reducedMotion: 'no-preference',
    })
    const p = await ctx.newPage()
    await p.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 25000 })
    await p.evaluate(() => document.fonts?.ready)
    await waitPaint(p, 700)
    const g = await getGeometry(p)
    summary.viewports[vp.tag] = g
    assert.equal(g.overflow, false, `Horizontal overflow detected at ${vp.tag}: ${g.scrollWidth} > ${g.innerWidth}`)

    const targetY =
      vp.width >= 1024
        ? Math.round(g.sectionTopDoc - 72 + Math.max(100, g.trackHeight - g.stickyHeight) * 0.65)
        : Math.max(0, Math.round(g.sectionTopDoc - 40))
    await p.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), targetY)
    await waitPaint(p, 650)
    if (vp.shot) {
      await p.screenshot({ path: join(outDir, `mentor-effect-${vp.tag}.png`), fullPage: false })
    }
    if (vp.tag === '390x844') {
      // Also capture bottom half of mobile section showing artwork + CTA
      await p.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), Math.max(0, g.sectionTopDoc + 220))
      await waitPaint(p, 550)
      await p.screenshot({ path: join(outDir, 'mentor-effect-390x844-scrolled.png'), fullPage: false })
    }
    await ctx.close()
  }

  // 3. Reduced motion verification
  const rmCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  const rp = await rmCtx.newPage()
  await rp.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 25000 })
  await rp.evaluate(() => document.fonts?.ready)
  await waitPaint(rp, 600)
  const rg = await getGeometry(rp)
  await rp.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), Math.max(0, rg.sectionTopDoc - 72))
  await waitPaint(rp, 400)
  const rmState = await getTransforms(rp)
  summary.reducedMotion = rmState
  assert.equal(rmState.layers.bookmark.opacity, 1, 'Reduced-motion must display final bookmark immediately')
  assert.equal(rmState.strokes['plan-check'], 0, 'Reduced-motion must show completed checkmark immediately')
  await rp.screenshot({ path: join(outDir, 'mentor-effect-1440-reduced-motion.png'), fullPage: false })
  await rmCtx.close()
} finally {
  await browser.close()
  if (viteProc) viteProc.kill('SIGTERM')
}

console.log(JSON.stringify(summary, null, 2))
if (summary.errors.length > 0) {
  process.exitCode = 1
}
