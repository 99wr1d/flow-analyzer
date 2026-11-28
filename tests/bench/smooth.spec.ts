// Плавность воспроизведения с рисунками на экране (npm run bench -- smooth). НЕ часть обычного npm run test:e2e.
//
// Запуск:  FLOW_SMOOTH_VIDEO=<видео 25 к/с, от 20 с> npm run bench -- smooth
// Переменные: FLOW_SMOOTH_SEC (длина замера, 8), FLOW_SMOOTH_CASES (часть случаев через запятую),
//              FLOW_SMOOTH_PROFILE=1 — профиль процессора: самые дорогие функции по собственному времени.
import { test } from '@playwright/test'
import type { CDPSession, Page } from '@playwright/test'
import { statSync, writeFileSync } from 'fs'
import { join } from 'path'
import { DEFAULT_TAGS } from '../../src/shared/settings'
import { launch, makeUserData } from '../e2e/helpers'
import { uuid } from './gen'
import { record, summarize } from './results'

const VIDEO = process.env.FLOW_SMOOTH_VIDEO ?? ''
const SEC = Number(process.env.FLOW_SMOOTH_SEC ?? 8)
const CASES = process.env.FLOW_SMOOTH_CASES?.split(',') ?? null
const PROFILE = process.env.FLOW_SMOOTH_PROFILE === '1'
const FROM = 2
const LEN = SEC + 8
const FPS = Number(process.env.FLOW_SMOOTH_FPS ?? 25)

test.skip(!VIDEO, 'Задайте FLOW_SMOOTH_VIDEO')

type Obj = Record<string, unknown>
const style = { color: '#c8ff3d', width: 0.006, dash: 'solid' }
const timing = { mode: 'range', start: 0, duration: Math.min(60, FROM + LEN) }

/** Ключ на каждом кадре, как после слежения: точки плавно ходят по кругу. */
function keys(geom: (dx: number, dy: number) => Obj): Obj[] {
  return Array.from({ length: Math.round(timing.duration * FPS) }, (_, i) => {
    const t = i / FPS
    return {
      t,
      ease: 'linear',
      auto: true,
      geom: geom(0.06 * Math.sin(t * 1.7), 0.04 * Math.cos(t * 1.3))
    }
  })
}

let next = 1
const base = (): Obj => ({ id: uuid(300000 + next++), space: 'screen', timing })
const at = (i: number): { x: number; y: number } => ({
  x: 0.18 + (i % 4) * 0.2,
  y: 0.4 + Math.floor(i / 4) * 0.22
})

function circle(i: number, move: boolean, extra: Obj = {}): Obj {
  const c = at(i)
  const geom = (dx: number, dy: number): Obj => ({
    p1: { x: c.x - 0.04 + dx, y: c.y - 0.025 + dy },
    p2: { x: c.x + 0.04 + dx, y: c.y + 0.025 + dy }
  })
  return {
    ...base(),
    type: 'circle',
    ...geom(0, 0),
    style,
    glow: true,
    underPlayers: true,
    ...(move ? { keyframes: keys(geom) } : {}),
    ...extra
  }
}

function label(i: number, move: boolean): Obj {
  const c = at(i)
  const geom = (dx: number, dy: number): Obj => ({
    pos: { x: c.x - 0.03 + dx, y: c.y - 0.14 + dy }
  })
  return {
    ...base(),
    type: 'text',
    ...geom(0, 0),
    text: `Игрок ${i + 1}`,
    style: { color: '#c8ff3d', size: 0.035, background: false, shadow: true },
    ...(move ? { keyframes: keys(geom) } : {})
  }
}

function arrow(i: number, extra: Obj = {}): Obj {
  const c = at(i)
  return {
    ...base(),
    type: 'arrow',
    p1: c,
    p2: { x: c.x + 0.14, y: c.y - 0.1 },
    style,
    glow: true,
    underPlayers: true,
    ...extra
  }
}

function spot(i: number, move: boolean, extra: Obj = {}): Obj {
  const c = at(i)
  const geom = (dx: number, dy: number): Obj => ({
    p1: { x: c.x - 0.035 + dx, y: c.y - 0.16 + dy },
    p2: { x: c.x + 0.035 + dx, y: c.y + 0.01 + dy }
  })
  return {
    ...base(),
    type: 'spot',
    ...geom(0, 0),
    dim: 0.55,
    style,
    underPlayers: false,
    ...(move ? { keyframes: keys(geom) } : {}),
    ...extra
  }
}

function link(n: number, move: boolean): Obj {
  const geom = (dx: number, dy: number): Obj => ({
    points: Array.from({ length: n }, (_, i) => ({ x: at(i).x + dx, y: at(i).y + dy }))
  })
  return {
    ...base(),
    type: 'link',
    ...geom(0, 0),
    closed: true,
    fillOpacity: 0.12,
    rings: true,
    glow: true,
    underPlayers: true,
    style,
    ...(move ? { keyframes: keys(geom) } : {})
  }
}

function loupe(i: number): Obj {
  const c = at(i)
  const geom = (dx: number, dy: number): Obj => ({
    pos: { x: c.x + dx, y: 0.2 + dy },
    src: { x: c.x + dx, y: c.y + dy }
  })
  return {
    ...base(),
    type: 'loupe',
    ...geom(0, 0),
    radius: 0.14,
    zoom: 2,
    style,
    keyframes: keys(geom)
  }
}

const range = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))

const SCENES: Record<string, () => Obj[]> = {
  empty: () => [],
  static: () => [...range(4, (i) => circle(i, false)), arrow(4), label(5, false)],
  tracked: () => [...range(4, (i) => circle(i, true)), ...range(4, (i) => label(i, true))],
  trackedTop: () => [
    ...range(4, (i) => circle(i, true, { underPlayers: false })),
    ...range(4, (i) => label(i, true))
  ],
  pulse: () => [
    ...range(3, (i) => circle(i, false, { look: 'target', pulse: true })),
    arrow(4, { reveal: 3 })
  ],
  spotlight: () => range(3, (i) => spot(i, true)),
  pillar: () => range(3, (i) => spot(i, true, { form: 'pillar', dimmed: false })),
  link: () => [link(5, true)],
  loupe: () => [loupe(1), loupe(6)]
}

function writeProject(path: string, annotations: Obj[]): void {
  const name = VIDEO.split(/[\\/]/).pop() as string
  writeFileSync(
    path,
    JSON.stringify({
      format: 'flowanalyzer-project',
      version: 1,
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-01T10:00:00.000Z',
      appVersion: '0.21.0',
      video: {
        path: VIDEO,
        relativePath: null,
        fileName: name,
        sizeBytes: statSync(VIDEO).size,
        fps: FPS,
        fpsSource: 'container',
        duration: 60
      },
      annotations,
      calibrations: [],
      episodes: [],
      tags: DEFAULT_TAGS,
      ui: { lastTime: FROM },
      meta: { title: 'Плавность', type: 'match', date: '2026-01-01' }
    }),
    'utf8'
  )
}

interface Run {
  gaps: number[]
  longTasks: number[]
  frames: number
  dropped: number
  underFrames: number
  underRasters: number
}

async function play(win: Page): Promise<Run> {
  return win.evaluate(
    async ({ from, sec }) => {
      const v = document.querySelector('video')!
      v.pause()
      await new Promise<void>((res) => {
        v.addEventListener('seeked', () => res(), { once: true })
        v.currentTime = from
      })
      await new Promise((r) => setTimeout(r, 500))
      const gaps: number[] = []
      const longTasks: number[] = []
      const po = new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => longTasks.push(e.duration))
      )
      po.observe({ entryTypes: ['longtask'] })
      const under = (): { f: number; r: number } => {
        const c = document.querySelector<HTMLCanvasElement>('[data-testid="under-canvas"]')
        return { f: Number(c?.dataset.frames ?? 0), r: Number(c?.dataset.rasters ?? 0) }
      }
      const u0 = under()
      const q0 = v.getVideoPlaybackQuality()
      await v.play()
      await new Promise<void>((res) => {
        const t0 = performance.now()
        let prev = t0
        const tick = (now: number): void => {
          gaps.push(now - prev)
          prev = now
          if (now - t0 < sec * 1000) requestAnimationFrame(tick)
          else res()
        }
        requestAnimationFrame(tick)
      })
      const q = v.getVideoPlaybackQuality()
      const u = under()
      po.disconnect()
      v.pause()
      return {
        gaps: gaps.slice(1),
        longTasks,
        frames: q.totalVideoFrames - q0.totalVideoFrames,
        dropped: q.droppedVideoFrames - q0.droppedVideoFrames,
        underFrames: u.f - u0.f,
        underRasters: u.r - u0.r
      }
    },
    { from: FROM, sec: SEC }
  )
}

async function metrics(cdp: CDPSession): Promise<Record<string, number>> {
  const { metrics } = await cdp.send('Performance.getMetrics')
  return Object.fromEntries(metrics.map((m) => [m.name, m.value]))
}

interface ProfileNode {
  id: number
  callFrame: { functionName: string; url: string; lineNumber: number }
}

/** Собственное время функций: что именно занимает главный поток. */
function hot(profile: {
  nodes: ProfileNode[]
  samples?: number[]
  timeDeltas?: number[]
}): string[] {
  const self = new Map<number, number>()
  profile.samples?.forEach((id, i) =>
    self.set(id, (self.get(id) ?? 0) + (profile.timeDeltas?.[i] ?? 0))
  )
  const by = new Map<string, number>()
  for (const n of profile.nodes) {
    const f = n.callFrame
    if (f.functionName === '(idle)') continue
    const name = `${f.functionName || '(anon)'} ${f.url.split('/').pop() ?? ''}:${f.lineNumber + 1}`
    by.set(name, (by.get(name) ?? 0) + (self.get(n.id) ?? 0))
  }
  return [...by]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([name, us]) => `${Math.round(us / 1000 / SEC)} мс/с  ${name}`)
}

for (const [name, scene] of Object.entries(SCENES)) {
  test(`плавность: ${name}`, async () => {
    test.skip(CASES !== null && !CASES.includes(name))
    next = 1
    const userData = makeUserData()
    const file = join(userData, 'smooth.flowproj')
    writeProject(file, scene())
    const { app, win } = await launch({
      userData,
      args: [file],
      env: { FLOW_BENCH: '1', FLOW_AUTOSAVE_MS: '3600000' }
    })
    try {
      await win.waitForFunction(
        () => (document.querySelector('video')?.readyState ?? 0) >= 2,
        null,
        {
          timeout: 60_000
        }
      )
      await win.waitForTimeout(1500)
      const cdp = await win.context().newCDPSession(win)
      await cdp.send('Performance.enable')
      if (PROFILE) {
        await cdp.send('Profiler.enable')
        await cdp.send('Profiler.start')
      }
      await app.evaluate(({ app: a }) => a.getAppMetrics())
      const m0 = await metrics(cdp)
      const r = await play(win)
      const m1 = await metrics(cdp)
      const procs = await app.evaluate(({ app: a }) =>
        a.getAppMetrics().map((p) => ({ type: p.type, cpu: p.cpu.percentCPUUsage }))
      )
      const wall = m1.Timestamp - m0.Timestamp
      const perSec = (k: string): number => Math.round(((m1[k] - m0[k]) / wall) * 1000)
      const cpu = (type: string): number =>
        Math.round(procs.filter((p) => p.type === type).reduce((a, p) => a + p.cpu, 0) * 10) / 10
      record('smooth', name, {
        rafMs: summarize(r.gaps),
        rafOver25: r.gaps.filter((g) => g > 25).length,
        longTasks: r.longTasks.length,
        longTaskMaxMs: Math.round(Math.max(0, ...r.longTasks)),
        video: `${r.dropped} из ${r.frames} потеряно`,
        under: `${r.underFrames} кадров, ${r.underRasters} растров`,
        mainThreadMsPerSec: perSec('TaskDuration'),
        scriptMsPerSec: perSec('ScriptDuration'),
        styleLayoutMsPerSec: perSec('RecalcStyleDuration') + perSec('LayoutDuration'),
        cpuPercent: { renderer: cpu('Tab'), gpu: cpu('GPU') }
      })
      if (PROFILE) {
        const { profile } = await cdp.send('Profiler.stop')
        record('smooth_profile', name, hot(profile))
      }
    } finally {
      await app.close()
    }
  })
}

/** Счётчик показанных кадров видео: моменты смены картинки. */
async function watchFrames(win: Page): Promise<void> {
  await win.evaluate(() => {
    const v = document.querySelector('video')!
    const w = window as unknown as { __shown: number[]; __watch: boolean }
    w.__shown = []
    w.__watch = true
    const loop = (now: number): void => {
      w.__shown.push(now)
      if (w.__watch) v.requestVideoFrameCallback(loop)
    }
    v.requestVideoFrameCallback(loop)
  })
}

async function shownFrames(win: Page): Promise<{ perSec: number; gapMs: unknown }> {
  const t = await win.evaluate(() => {
    const w = window as unknown as { __shown: number[]; __watch: boolean }
    w.__watch = false
    return w.__shown
  })
  const gaps = t.slice(1).map((x, i) => x - t[i])
  const total = t.length > 1 ? (t[t.length - 1] - t[0]) / 1000 : 0
  return {
    perSec: total > 0 ? Math.round((gaps.length / total) * 10) / 10 : 0,
    gapMs: summarize(gaps)
  }
}

/** Ведёт мышь туда-обратно с шагом около 8 мс, как рука. */
async function sweep(win: Page, x0: number, x1: number, y: number, ms: number): Promise<number> {
  await win.mouse.move(x0, y)
  await win.mouse.down()
  const t0 = Date.now()
  let moves = 0
  while (Date.now() - t0 < ms) {
    const phase = ((Date.now() - t0) % 3000) / 3000
    const k = phase < 0.5 ? phase * 2 : 2 - phase * 2
    await win.mouse.move(x0 + (x1 - x0) * k, y)
    moves += 1
    await win.waitForTimeout(6)
  }
  await win.mouse.up()
  return moves
}

async function openScene(annotations: Obj[]): Promise<Awaited<ReturnType<typeof launch>>> {
  const userData = makeUserData()
  const file = join(userData, 'smooth.flowproj')
  writeProject(file, annotations)
  const ctx = await launch({
    userData,
    args: [file],
    env: { FLOW_BENCH: '1', FLOW_AUTOSAVE_MS: '3600000' }
  })
  await ctx.win.waitForFunction(
    () => (document.querySelector('video')?.readyState ?? 0) >= 2,
    null,
    { timeout: 60_000 }
  )
  await ctx.win.waitForTimeout(1500)
  return ctx
}

test('плавность: перемотка протяжкой и шаг с удержанием', async () => {
  test.skip(CASES !== null && !CASES.includes('scrub'))
  for (const [name, annotations] of [
    ['empty', [] as Obj[]],
    ['tracked', SCENES.tracked()]
  ] as const) {
    const { app, win } = await openScene(annotations)
    try {
      // Протяжка по линейке в пределах первых минут и по всей длине.
      const ruler = (await win.getByTestId('ruler').boundingBox())!
      const y = ruler.y + ruler.height / 2
      await watchFrames(win)
      const moves = await sweep(win, ruler.x + 4, ruler.x + ruler.width - 4, y, 6000)
      record('scrub', `${name}_whole`, { moves, ...(await shownFrames(win)) })
      await win.waitForTimeout(500)
      await watchFrames(win)
      await sweep(win, ruler.x + 4, ruler.x + ruler.width * 0.03, y, 6000)
      record('scrub', `${name}_near`, await shownFrames(win))
      await win.waitForTimeout(500)
      // Удержание стрелки: автоповтор клавиатуры около 30 нажатий в секунду.
      await watchFrames(win)
      const t0 = Date.now()
      while (Date.now() - t0 < 4000) {
        await win.keyboard.down('ArrowRight')
        await win.waitForTimeout(30)
      }
      await win.keyboard.up('ArrowRight')
      record('scrub', `${name}_holdArrow`, await shownFrames(win))
    } finally {
      await app.close()
    }
  }
})

test('плавность: перетаскивание рисунка', async () => {
  test.skip(CASES !== null && !CASES.includes('drag'))
  for (const under of [true, false]) {
    next = 1
    const { app, win } = await openScene([
      circle(1, false, { underPlayers: under }),
      label(2, false)
    ])
    try {
      const layer = (await win.getByTestId('annotation-layer').boundingBox())!
      const c = at(1)
      const cdp = await win.context().newCDPSession(win)
      await cdp.send('Performance.enable')
      await win.evaluate(() => {
        const w = window as unknown as { __long: number[] }
        w.__long = []
        new PerformanceObserver((l) =>
          l.getEntries().forEach((e) => w.__long.push(e.duration))
        ).observe({ entryTypes: ['longtask'] })
      })
      const m0 = await metrics(cdp)
      // Тянем круг за его середину.
      const y = layer.y + c.y * layer.height
      const moves = await sweep(
        win,
        layer.x + c.x * layer.width,
        layer.x + (c.x + 0.3) * layer.width,
        y,
        5000
      )
      const m1 = await metrics(cdp)
      const wall = m1.Timestamp - m0.Timestamp
      record('drag', under ? 'under' : 'over', {
        moves,
        mainThreadMsPerSec: Math.round(((m1.TaskDuration - m0.TaskDuration) / wall) * 1000),
        longTasks: await win.evaluate(
          () => (window as unknown as { __long: number[] }).__long.length
        )
      })
    } finally {
      await app.close()
    }
  }
})

test('плавность: отставание слоя «под игроками» от кадра', async () => {
  test.skip(CASES !== null && !CASES.includes('lag'))
  for (const name of ['tracked', 'link', 'pulse']) {
    next = 1
    const { app, win } = await openScene(SCENES[name]())
    try {
      const lag = await win.evaluate(
        async ({ from }) => {
          const v = document.querySelector('video')!
          const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="under-canvas"]')!
          v.currentTime = from
          await new Promise((r) => setTimeout(r, 500))
          const out: number[] = []
          let frameAt = 0
          let running = true
          const loop = (now: number): void => {
            frameAt = now
            if (running) v.requestVideoFrameCallback(loop)
          }
          v.requestVideoFrameCallback(loop)
          const mo = new MutationObserver(() => {
            if (frameAt) out.push(performance.now() - frameAt)
          })
          mo.observe(canvas, { attributeFilter: ['data-rasters'] })
          await v.play()
          await new Promise((r) => setTimeout(r, 4000))
          running = false
          mo.disconnect()
          v.pause()
          return out
        },
        { from: FROM }
      )
      record('lag', name, { rasterAfterFrameMs: summarize(lag) })
    } finally {
      await app.close()
    }
  }
})
