import { beforeEach, describe, expect, it } from 'vitest'
import { handleScrubSeeked, resetScrub, scrubPending, scrubTo } from './scrubber'

/** Как <video>: после присваивания currentTime идёт перемотка, пока не придёт seeked. */
function video(): { el: { seeking: boolean; currentTime: number }; issued: number[] } {
  const issued: number[] = []
  let time = 0
  const el = {
    seeking: false,
    get currentTime(): number {
      return time
    },
    set currentTime(t: number) {
      time = t
      issued.push(t)
      this.seeking = true
    }
  }
  return { el, issued }
}

describe('перемотка протяжкой', () => {
  beforeEach(() => resetScrub())

  it('первое движение перематывает сразу', () => {
    const { el, issued } = video()
    scrubTo(el, 10)
    expect(issued).toEqual([10])
    expect(scrubPending()).toBe(false)
  })

  it('пока идёт перемотка, новые движения не прерывают её; после seeked идёт только последнее место', () => {
    const { el, issued } = video()
    scrubTo(el, 10)
    scrubTo(el, 11)
    scrubTo(el, 12)
    scrubTo(el, 13)
    expect(issued).toEqual([10])
    expect(scrubPending()).toBe(true)
    el.seeking = false
    handleScrubSeeked(el)
    expect(issued).toEqual([10, 13])
    expect(scrubPending()).toBe(false)
    el.seeking = false
    handleScrubSeeked(el)
    expect(issued).toEqual([10, 13])
  })

  it('сброс забывает отложенное место', () => {
    const { el, issued } = video()
    scrubTo(el, 10)
    scrubTo(el, 20)
    resetScrub()
    el.seeking = false
    handleScrubSeeked(el)
    expect(issued).toEqual([10])
  })
})
