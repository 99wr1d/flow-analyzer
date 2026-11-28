// Единственный <video> приложения и команды управления им.
// Состояние (playing, currentTime, ...) обновляется событиями элемента — см. VideoView.
import { clamp } from './format'
import { secondsToFrames } from './frames'
import { resetScrub, scrubTo } from './scrubber'
import { resetStepper, stepFrames } from './stepper'
import { stepRate } from './speed'
import { usePlayerStore } from '../../store/playerStore'

let element: HTMLVideoElement | null = null

export function setVideoElement(el: HTMLVideoElement | null): void {
  element = el
  resetStepper()
  resetScrub()
}

function ready(): HTMLVideoElement | null {
  return element && usePlayerStore.getState().status === 'ready' ? element : null
}

export function togglePlay(): void {
  const el = ready()
  if (!el) return
  if (el.paused || el.ended) {
    el.play().catch(() => {
      /* воспроизведение прервано (например, новая загрузка) — не ошибка */
    })
  } else {
    el.pause()
  }
}

/** Перематывает на указанное время (секунды), не выходя за границы видео. */
export function seekTo(time: number): void {
  const el = ready()
  if (!el || !Number.isFinite(time)) return
  resetStepper()
  resetScrub()
  const target = clamp(time, 0, el.duration || 0)
  el.currentTime = target
  usePlayerStore.getState().setCurrentTime(target)
}

/** Перемотка при перетаскивании по полосе: не прерывает идущую перемотку (см. scrubber.ts). */
export function dragSeekTo(time: number): void {
  const el = ready()
  if (!el || !Number.isFinite(time)) return
  resetStepper()
  const target = clamp(time, 0, el.duration || 0)
  scrubTo(el, target)
  // Бегунок идёт за мышью сразу, не дожидаясь кадра.
  usePlayerStore.getState().setCurrentTime(target)
}

/** Шаг на delta кадров (отрицательное — назад); ставит на паузу. */
export function stepFrame(delta: number): void {
  const el = ready()
  if (!el) return
  resetScrub()
  stepFrames(el, delta)
}

/** Шаг на секунду вперёд (direction = 1) или назад (-1) с остановкой на границе кадра. */
export function stepSecond(direction: -1 | 1): void {
  const el = ready()
  if (!el) return
  resetScrub()
  stepFrames(el, direction * secondsToFrames(1, usePlayerStore.getState().fps))
}

export function seekBy(delta: number): void {
  if (element) seekTo(element.currentTime + delta)
}

export function setRate(rate: number): void {
  const el = ready()
  if (el) el.playbackRate = rate
}

export function changeRate(direction: -1 | 1): void {
  const el = ready()
  if (el) el.playbackRate = stepRate(el.playbackRate, direction)
}

export function setVolume(volume: number): void {
  if (!element) return
  const v = clamp(volume, 0, 1)
  element.volume = v
  if (v > 0 && element.muted) element.muted = false
}

export function toggleMute(): void {
  if (element) element.muted = !element.muted
}

export function getVideoElement(): HTMLVideoElement | null {
  return element
}

/** Точное текущее время: сам элемент знает его лучше, чем состояние, которое обновляется с задержкой. */
export function getCurrentTime(): number {
  return element ? element.currentTime : usePlayerStore.getState().currentTime
}

/** Запускает воспроизведение (не переключает). */
export function playVideo(): void {
  const el = ready()
  if (el && (el.paused || el.ended)) {
    el.play().catch(() => {
      /* воспроизведение прервано — не ошибка */
    })
  }
}
