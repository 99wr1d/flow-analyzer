// Перемотка протяжкой. Присваивание currentTime во время перемотки отменяет её, поэтому при быстром движении мыши
// (события чаще, чем успевает декодер) картинка замирает: на 4K HEVC — 1–2 кадра в секунду. Пока перемотка идёт,
// запоминаем только последнее место и отправляем его после seeked.

type Seekable = Pick<HTMLMediaElement, 'seeking' | 'currentTime'>

let next: number | null = null

export function resetScrub(): void {
  next = null
}

/** Есть место, до которого ещё не дошли: положение мыши новее, чем currentTime элемента. */
export function scrubPending(): boolean {
  return next !== null
}

export function scrubTo(el: Seekable, time: number): void {
  if (el.seeking) {
    next = time
    return
  }
  next = null
  el.currentTime = time
}

/** Вызывается из события seeked элемента <video>. */
export function handleScrubSeeked(el: Seekable): void {
  if (next !== null) scrubTo(el, next)
}
